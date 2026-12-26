import type { LanguageCode, TelemetryEntry, TranslationStyle } from "./types";

const SARVAM_BASE_URL = "https://api.sarvam.ai";

function formatSarvamError(prefix: string, status: number, rawBody: string): string {
  try {
    const parsed = JSON.parse(rawBody) as {
      message?: string;
      detail?: string;
      error?: { message?: string; code?: string };
    };
    const msg = parsed.error?.message || parsed.message || parsed.detail || rawBody;
    return `${prefix} (${status}): ${msg}`;
  } catch {
    return `${prefix} (${status}): ${rawBody}`;
  }
}

export function isInsufficientCreditsError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return msg.includes("(402)") || msg.toLowerCase().includes("insufficient credit");
}

export function getSarvamApiKey(): string | null {
  const key = process.env.SARVAM_API_KEY?.trim();
  if (!key || key === "your_sarvam_api_subscription_key_here") {
    return null;
  }
  return key;
}

export function buildSarvamHeaders(isJson = true): Record<string, string> {
  const key = getSarvamApiKey();
  if (!key) {
    throw new Error("SARVAM_API_KEY is missing in .env.local");
  }
  const headers: Record<string, string> = {
    "api-subscription-key": key,
  };
  if (isJson) {
    headers["Content-Type"] = "application/json";
  }
  return headers;
}

export function estimateTokenCount(text: string): number {
  return Math.max(1, Math.ceil(text.length / 4));
}

export function createTelemetry(
  step: string,
  model: string,
  startedAt: number,
  estimatedCostInr: number,
  mode: "live" | "demo"
): TelemetryEntry {
  return {
    id: `${step}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    step,
    model,
    latencyMs: Math.max(1, Math.round(performance.now() - startedAt)),
    estimatedCostInr: Number(estimatedCostInr.toFixed(5)),
    mode,
    timestamp: Date.now(),
  };
}

/**
 * 1. Document AI (Sarvam Vision): Submit parse job
 */
export async function submitDocumentParseJob(
  file: Blob,
  fileName: string,
  language: LanguageCode
): Promise<{ jobId: string; status: string }> {
  const form = new FormData();
  form.append("file", file, fileName);
  form.append("language", language);
  form.append("output_format", "md");

  const startRes = await fetch(`${SARVAM_BASE_URL}/doc-ai/v1/job/parse`, {
    method: "POST",
    headers: buildSarvamHeaders(false),
    body: form,
  });

  if (!startRes.ok) {
    const errText = await startRes.text();
    throw new Error(formatSarvamError("Document AI submit failed", startRes.status, errText));
  }

  const startData = (await startRes.json()) as { job_id?: string; status?: string };
  if (!startData.job_id) {
    throw new Error("Document AI did not return a job_id");
  }

  return {
    jobId: startData.job_id,
    status: (startData.status ?? "pending").toLowerCase(),
  };
}

/**
 * 1b. Document AI: Check job status and fetch structured blocks when complete
 */
export async function checkDocumentParseJob(jobId: string): Promise<{
  status: string;
  pagesProcessed: number;
  pagesTotal: number;
  markdown?: string;
  pageCount?: number;
  errorMessage?: string;
}> {
  const statusRes = await fetch(`${SARVAM_BASE_URL}/doc-ai/v1/job/${jobId}/status`, {
    headers: buildSarvamHeaders(false),
  });
  if (!statusRes.ok) {
    const errText = await statusRes.text();
    throw new Error(formatSarvamError("Document AI status check failed", statusRes.status, errText));
  }

  const statusData = (await statusRes.json()) as {
    job_state?: string;
    status?: string;
    error_message?: string;
    usage?: { pages_total?: number; pages_processed?: number };
  };

  const status = (statusData.status ?? statusData.job_state ?? "pending").toLowerCase();
  const pagesTotal = statusData.usage?.pages_total ?? 0;
  const pagesProcessed = statusData.usage?.pages_processed ?? 0;

  if (status === "failed" || status === "rejected") {
    return {
      status,
      pagesProcessed,
      pagesTotal,
      errorMessage: statusData.error_message || `Document AI job ${status}`,
    };
  }

  if (status !== "completed" && status !== "partially_completed") {
    return { status, pagesProcessed, pagesTotal };
  }

  const resultsRes = await fetch(`${SARVAM_BASE_URL}/doc-ai/v1/job/${jobId}/results`, {
    headers: buildSarvamHeaders(false),
  });
  if (!resultsRes.ok) {
    const errText = await resultsRes.text();
    throw new Error(formatSarvamError("Document AI results fetch failed", resultsRes.status, errText));
  }

  const resultsJson = (await resultsRes.json()) as Record<string, unknown>;
  const extracted = extractTextFromDocAiResults(resultsJson);
  return {
    status,
    pagesProcessed,
    pagesTotal: pagesTotal || extracted.pageCount,
    markdown: extracted.markdown,
    pageCount: extracted.pageCount,
  };
}

interface DocAiBlock {
  text?: string;
  layout_tag?: string;
  reading_order?: number;
}

interface DocAiPage {
  markdown?: string;
  text?: string;
  blocks?: DocAiBlock[];
}

function formatDocAiPages(pages: DocAiPage[]): string[] {
  const pageTexts: string[] = [];
  for (const page of pages) {
    if (typeof page.markdown === "string" && page.markdown.trim()) {
      pageTexts.push(page.markdown.trim());
    } else if (typeof page.text === "string" && page.text.trim()) {
      pageTexts.push(page.text.trim());
    } else if (Array.isArray(page.blocks)) {
      const sorted = [...page.blocks].sort(
        (a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0)
      );
      const blockLines = sorted
        .map((b) => {
          const text = typeof b.text === "string" ? b.text.trim() : "";
          if (!text) return "";
          const tag = (b.layout_tag ?? "").toLowerCase();
          if (tag.includes("title") || tag === "h1") return `# ${text}`;
          if (tag.includes("heading") || tag.includes("header") || tag === "h2") return `## ${text}`;
          return text;
        })
        .filter(Boolean);
      if (blockLines.length > 0) pageTexts.push(blockLines.join("\n\n"));
    }
  }
  return pageTexts;
}

function extractTextFromDocAiResults(payload: Record<string, unknown>): {
  markdown: string;
  pageCount: number;
} {
  if (typeof payload.markdown === "string" && payload.markdown.trim()) {
    return { markdown: payload.markdown.trim(), pageCount: Number(payload.total_pages ?? 1) };
  }

  // Current /doc-ai/v1/job/{id}/results returns { documents: [{ pages: [{ blocks: [...] }] }] }
  if (Array.isArray(payload.documents)) {
    const allChunks: string[] = [];
    let totalPages = 0;
    for (const doc of payload.documents) {
      if (typeof doc !== "object" || doc === null) continue;
      const d = doc as { pages?: DocAiPage[]; page_count?: number };
      const docPages = Array.isArray(d.pages) ? d.pages : [];
      totalPages += d.page_count ?? docPages.length;
      allChunks.push(...formatDocAiPages(docPages));
    }
    if (allChunks.length > 0) {
      return {
        markdown: allChunks.join("\n\n---\n\n"),
        pageCount: totalPages || allChunks.length,
      };
    }
  }

  const pages = Array.isArray(payload.pages)
    ? (payload.pages as DocAiPage[])
    : Array.isArray(payload.results)
      ? (payload.results as DocAiPage[])
      : [];

  const chunks = formatDocAiPages(pages);
  return {
    markdown: chunks.join("\n\n---\n\n") || "No readable text found in document.",
    pageCount: pages.length || 1,
  };
}

/**
 * Split arbitrary text into chunks guaranteed to be <= maxChars,
 * preferring paragraph, newline, sentence, and word boundaries.
 */
function chunkTextForTranslation(input: string, maxChars: number): string[] {
  const pushWithHardCap = (segment: string, out: string[]) => {
    let remaining = segment.trim();
    while (remaining.length > maxChars) {
      let splitAt = remaining.lastIndexOf(" ", maxChars);
      if (splitAt < Math.floor(maxChars * 0.4)) {
        splitAt = maxChars;
      }
      out.push(remaining.slice(0, splitAt).trim());
      remaining = remaining.slice(splitAt).trim();
    }
    if (remaining) out.push(remaining);
  };

  const rawSegments: string[] = [];
  for (const para of input.split(/\n{2,}/)) {
    const p = para.trim();
    if (!p) continue;
    if (p.length <= maxChars) {
      rawSegments.push(p);
      continue;
    }
    for (const line of p.split(/\n+/)) {
      const l = line.trim();
      if (!l) continue;
      if (l.length <= maxChars) {
        rawSegments.push(l);
        continue;
      }
      const sentences = l.split(/(?<=[.!?।])\s+/);
      for (const s of sentences) {
        pushWithHardCap(s, rawSegments);
      }
    }
  }

  const batches: string[] = [];
  let current = "";
  for (const seg of rawSegments) {
    const joined = current ? `${current}\n\n${seg}` : seg;
    if (joined.length > maxChars && current.length > 0) {
      batches.push(current);
      current = seg;
    } else {
      current = joined;
    }
  }
  if (current) batches.push(current);

  return batches.length > 0 ? batches : [input.slice(0, maxChars)];
}

/**
 * 2. Translation: Mayura (code-mixed / colloquial) or Sarvam Translate (formal)
 */
export async function translateWithSarvam(params: {
  input: string;
  sourceLanguageCode: LanguageCode;
  targetLanguageCode: LanguageCode;
  style: TranslationStyle;
}): Promise<{ translatedText: string; modelUsed: string }> {
  const useFormalModel = params.style === "formal";
  const model = useFormalModel ? "sarvam-translate:v1" : "mayura:v1";
  // Mayura enforces <= 1000-2000 chars depending on mode; keep every batch strictly safe.
  const maxBatchChars = useFormalModel ? 1600 : 900;

  const batches = chunkTextForTranslation(params.input, maxBatchChars);
  const translatedBatches: string[] = [];

  for (let i = 0; i < batches.length; i += 4) {
    const slice = batches.slice(i, i + 4);
    const results = await Promise.all(
      slice.map(async (batch) => {
        const body: Record<string, unknown> = {
          input: batch,
          source_language_code: params.sourceLanguageCode,
          target_language_code: params.targetLanguageCode,
          model,
          mode: useFormalModel ? "formal" : params.style,
        };
        if (!useFormalModel) {
          body.numerals_format = "international";
        }

        const res = await fetch(`${SARVAM_BASE_URL}/translate`, {
          method: "POST",
          headers: buildSarvamHeaders(true),
          body: JSON.stringify(body),
        });
        if (!res.ok) {
          const err = await res.text();
          throw new Error(formatSarvamError("Translate failed", res.status, err));
        }
        const data = (await res.json()) as { translated_text?: string };
        return data.translated_text ?? "";
      })
    );
    translatedBatches.push(...results);
  }

  return {
    translatedText: translatedBatches.join("\n\n"),
    modelUsed: model,
  };
}

/**
 * 3. Speech-to-Text: Saaras v4 with codemix/transcribe/translate support
 */
export async function transcribeWithSaaras(params: {
  file: Blob;
  fileName: string;
  mode?: "codemix" | "transcribe" | "translate" | "translit" | "verbatim";
  languageCode?: string;
}): Promise<{ transcript: string; languageCode?: string }> {
  const form = new FormData();
  form.append("file", params.file, params.fileName);
  form.append("model", "saaras:v4");
  form.append("mode", params.mode ?? "codemix");
  if (params.languageCode) {
    form.append("language_code", params.languageCode);
  }

  const res = await fetch(`${SARVAM_BASE_URL}/speech-to-text`, {
    method: "POST",
    headers: buildSarvamHeaders(false),
    body: form,
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(formatSarvamError("Saaras v4 STT failed", res.status, err));
  }

  const data = (await res.json()) as { transcript?: string; language_code?: string };
  return {
    transcript: data.transcript ?? "",
    languageCode: data.language_code,
  };
}

/**
 * 4. Sarvam 105B Chat Completions (OpenAI-compatible /v2/chat/completions)
 */
export async function chatWithSarvam105B(params: {
  messages: Array<{ role: "system" | "user" | "assistant"; content: string }>;
  model?: "sarvam-105b" | "sarvam-105b-conversations";
  maxTokens?: number;
  temperature?: number;
  reasoningEffort?: "none" | "low" | "medium" | "high";
  jsonMode?: boolean;
}): Promise<{ content: string; inputTokens: number; outputTokens: number }> {
  const body: Record<string, unknown> = {
    model: params.model ?? "sarvam-105b",
    messages: params.messages,
    max_tokens: params.maxTokens ?? 1800,
    temperature: params.temperature ?? 0.3,
  };
  if (params.reasoningEffort) {
    body.reasoning_effort = params.reasoningEffort;
  }
  if (params.jsonMode) {
    body.response_format = { type: "json_object" };
  }

  const res = await fetch(`${SARVAM_BASE_URL}/v2/chat/completions`, {
    method: "POST",
    headers: buildSarvamHeaders(true),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(formatSarvamError("Sarvam 105B failed", res.status, err));
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number };
  };

  return {
    content: data.choices?.[0]?.message?.content ?? "",
    inputTokens: data.usage?.prompt_tokens ?? 0,
    outputTokens: data.usage?.completion_tokens ?? 0,
  };
}

export type PrismQuestionSpec =
  | { type: "noul"; instructions: string }
  | { type: "choice"; instructions: string; criteria: Record<string, string> }
  | { type: "score"; instructions: string; criteria: string[] };

export interface PrismApiResponse {
  model: string;
  answers: Record<
    string,
    | { type: "noul"; noul: number }
    | { type: "choice"; choice: string; probabilities: Record<string, number>; confidence: number }
    | { type: "score"; score: number; probabilities: number[]; confidence: number; legend?: string[] }
  >;
}

/**
 * 5. Sarvam Prism (Decisions API: POST /v2/systemone)
 */
export async function decideWithPrism(params: {
  state: string;
  questions: Record<string, PrismQuestionSpec>;
}): Promise<PrismApiResponse> {
  const res = await fetch(`${SARVAM_BASE_URL}/v2/systemone`, {
    method: "POST",
    headers: buildSarvamHeaders(true),
    body: JSON.stringify({
      model: "sarvam-prism",
      state: params.state,
      questions: params.questions,
    }),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(formatSarvamError("Sarvam Prism failed", res.status, err));
  }

  return (await res.json()) as PrismApiResponse;
}

/**
 * 6. Bulbul v4 Flash Text-to-Speech (POST /text-to-speech)
 */
export async function synthesizeWithBulbul(params: {
  text: string;
  targetLanguageCode: LanguageCode;
  speaker?: string;
  pace?: number;
}): Promise<{ audioBase64: string }> {
  const body: Record<string, unknown> = {
    text: params.text.slice(0, 1400),
    target_language_code: params.targetLanguageCode,
    model: "bulbul:v4-flash",
    speaker: params.speaker ?? "shubh_enhi_ads",
    pace: params.pace ?? 1.0,
  };

  const res = await fetch(`${SARVAM_BASE_URL}/text-to-speech`, {
    method: "POST",
    headers: buildSarvamHeaders(true),
    body: JSON.stringify(body),
  });

  if (!res.ok) {
    const err = await res.text();
    throw new Error(formatSarvamError("Bulbul v4 Flash failed", res.status, err));
  }

  const data = (await res.json()) as { audios?: string[] };
  const audioBase64 = data.audios?.[0] ?? "";
  if (!audioBase64) {
    throw new Error("Bulbul returned empty audio array");
  }
  return { audioBase64 };
}

export function safeParseJson<T>(raw: string): T | null {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    return JSON.parse(cleaned) as T;
  } catch {
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    try {
      return JSON.parse(match[0]) as T;
    } catch {
      return null;
    }
  }
}
