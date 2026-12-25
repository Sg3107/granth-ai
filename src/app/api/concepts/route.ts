import { NextResponse } from "next/server";
import {
  chatWithSarvam105B,
  createTelemetry,
  estimateTokenCount,
  getSarvamApiKey,
  isInsufficientCreditsError,
  safeParseJson,
} from "@/lib/sarvam";
import type { ConceptNode } from "@/lib/types";

interface ConceptExtractionResponse {
  title?: string;
  concepts?: Array<{
    title: string;
    summary: string;
    keyTerms?: string[];
  }>;
  commonMisconception?: string;
}

function buildHeuristicConcepts(text: string): {
  concepts: ConceptNode[];
  commonMisconception: string;
} {
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 25);

  const picked = sentences.slice(0, 3);
  const concepts: ConceptNode[] = (picked.length > 0 ? picked : [text.slice(0, 140)]).map(
    (s, idx) => {
      const words = s
        .replace(/[^a-zA-Z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 4)
        .slice(0, 4);
      return {
        id: `c${idx + 1}`,
        title: words.slice(0, 3).join(" ") || `Key Concept ${idx + 1}`,
        summary: s.slice(0, 160),
        keyTerms: words,
      };
    }
  );

  return {
    concepts,
    commonMisconception:
      "Confusing surface definitions with the underlying cause-and-effect mechanism.",
  };
}

export async function POST(req: Request) {
  const startedAt = performance.now();
  try {
    const body = (await req.json()) as { title?: string; text?: string };
    const text = (body.text ?? "").trim();
    if (!text || text.length < 30) {
      return NextResponse.json(
        { error: "Please provide at least a short paragraph to analyze." },
        { status: 400 }
      );
    }

    if (!getSarvamApiKey()) {
      const heuristic = buildHeuristicConcepts(text);
      return NextResponse.json({
        title: body.title?.trim() || "Custom Study Chapter",
        concepts: heuristic.concepts,
        commonMisconception: heuristic.commonMisconception,
        telemetry: createTelemetry("Concept Extraction", "sarvam-105b", startedAt, 0, "demo"),
      });
    }

    const prompt = `Extract 3 to 4 atomic testable concepts and 1 common misconception from this study passage.
Return ONLY valid JSON with this exact schema:
{
  "title": "concise chapter title",
  "concepts": [
    { "title": "short concept name", "summary": "1-sentence core truth", "keyTerms": ["term1", "term2", "term3"] }
  ],
  "commonMisconception": "1-sentence common trap learners fall into"
}

Passage:
${text.slice(0, 3500)}`;

    const llm = await chatWithSarvam105B({
      model: "sarvam-105b",
      messages: [
        { role: "system", content: "You are a precise curriculum designer. Output valid JSON only." },
        { role: "user", content: prompt },
      ],
      maxTokens: 450,
      temperature: 0.2,
      reasoningEffort: "none",
    }).catch((err) => {
      if (isInsufficientCreditsError(err)) return null;
      throw err;
    });

    if (!llm) {
      const heuristic = buildHeuristicConcepts(text);
      return NextResponse.json({
        title: body.title?.trim() || "Custom Study Chapter",
        concepts: heuristic.concepts,
        commonMisconception: heuristic.commonMisconception,
        telemetry: createTelemetry("Concept Extraction (402 fallback)", "sarvam-105b", startedAt, 0, "demo"),
      });
    }

    const parsed = safeParseJson<ConceptExtractionResponse>(llm.content);
    const fallback = buildHeuristicConcepts(text);
    const concepts: ConceptNode[] =
      parsed?.concepts && parsed.concepts.length > 0
        ? parsed.concepts.slice(0, 4).map((c, i) => ({
            id: `c${i + 1}`,
            title: c.title,
            summary: c.summary,
            keyTerms: Array.isArray(c.keyTerms) ? c.keyTerms.slice(0, 5) : [],
          }))
        : fallback.concepts;

    const inTok = llm.inputTokens || estimateTokenCount(prompt);
    const outTok = llm.outputTokens || estimateTokenCount(llm.content);
    const costInr = (inTok * 10 + outTok * 25) / 1_000_000;

    return NextResponse.json({
      title: body.title?.trim() || parsed?.title || "Custom Study Chapter",
      concepts,
      commonMisconception: parsed?.commonMisconception || fallback.commonMisconception,
      telemetry: createTelemetry("Concept Extraction", "sarvam-105b", startedAt, costInr, "live"),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Concept extraction failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
