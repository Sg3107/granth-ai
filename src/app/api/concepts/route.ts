import { NextResponse } from "next/server";
import {
  chatWithSarvam105B,
  createTelemetry,
  estimateTokenCount,
  getSarvamApiKey,
  isInsufficientCreditsError,
  safeParseJson,
} from "@/lib/sarvam";
import type { ConceptNode, GeneratedFlashcardDraft, KeyTakeaway } from "@/lib/types";

interface StudyPackResponse {
  title?: string;
  genre?: string;
  tldr?: string;
  concepts?: Array<{
    title: string;
    summary: string;
    analogy?: string;
    keyTerms?: string[];
  }>;
  commonMisconception?: string;
  starterFlashcards?: GeneratedFlashcardDraft[];
  keyTakeaways?: Array<{
    point: string;
    whyItMatters: string;
    rememberCue: string;
    sourcePages?: string;
  }>;
}

function buildHeuristicStudyPack(text: string, titleHint?: string): {
  title: string;
  genre: string;
  tldr: string;
  concepts: ConceptNode[];
  commonMisconception: string;
  starterFlashcards: GeneratedFlashcardDraft[];
  keyTakeaways: KeyTakeaway[];
} {
  const lower = text.toLowerCase();
  const genre =
    /virtue|ethics|soul|meaning|stoic|kant|plato|dharma|karma|philosophy|consciousness|wisdom/.test(lower)
      ? "Philosophy & Ethics"
      : /cell|atom|energy|molecule|force|quantum|photosynthesis|biology|physics|chemistry|evolution/.test(lower)
        ? "Natural Science"
        : /constitution|article|court|statute|parliament|rights|justice|law/.test(lower)
          ? "Law & Governance"
          : /inflation|repo|market|gdp|fiscal|monetary|economy|demand/.test(lower)
            ? "Economics & Policy"
            : "General Non-Fiction";

  const cleanText = text.replace(/\[Page\s+\d+\]/g, "").trim();
  const sentences = cleanText
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 30);

  const picked = sentences.slice(0, 3);
  const concepts: ConceptNode[] = (picked.length > 0 ? picked : [cleanText.slice(0, 160)]).map(
    (s, idx) => {
      const words = s
        .replace(/[^a-zA-Z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 4)
        .slice(0, 4);
      const conceptTitle = words.slice(0, 3).join(" ") || `Key Idea ${idx + 1}`;
      return {
        id: `c${idx + 1}`,
        title: conceptTitle,
        summary: s.slice(0, 180),
        analogy: `Connects directly to the main point in this ${genre} section.`,
        keyTerms: words,
      };
    }
  );

  const starterFlashcards: GeneratedFlashcardDraft[] = concepts.map((c) => ({
    front: `What is the key idea behind "${c.title}" in this passage?`,
    back: c.summary,
    genre,
    conceptTag: c.title,
    explanation: `In ${genre}, this passage explains: ${c.summary}`,
    memoryHook: `Focus on how ${c.title} drives the main takeaway.`,
  }));

  const keyTakeaways: KeyTakeaway[] = concepts.map((c, idx) => ({
    id: `k${idx + 1}`,
    point: c.summary,
    whyItMatters: `Demo/offline fallback summary for ${genre}. Add active Sarvam API credits for full AI-synthesized explanations across all pages.`,
    rememberCue: `Key idea #${idx + 1}: ${c.title}`,
  }));

  return {
    title: titleHint?.trim() || "Study Selection",
    genre,
    tldr: sentences[0]?.slice(0, 200) || cleanText.slice(0, 200),
    concepts,
    commonMisconception:
      "Confusing surface examples with the core idea presented in the pages.",
    starterFlashcards,
    keyTakeaways,
  };
}

function samplePassageForAnalysis(text: string, maxChars = 10000): string {
  if (text.length <= maxChars) return text;
  const third = Math.floor(maxChars / 3);
  const start = text.slice(0, third);
  const midStart = Math.floor((text.length - third) / 2);
  const middle = text.slice(midStart, midStart + third);
  const end = text.slice(text.length - third);
  return `${start}\n\n[...middle pages excerpt...]\n\n${middle}\n\n[...later pages excerpt...]\n\n${end}`;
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
      const heuristic = buildHeuristicStudyPack(text, body.title);
      return NextResponse.json({
        ...heuristic,
        telemetry: createTelemetry("Study Pack Build", "sarvam-105b", startedAt, 0, "demo"),
      });
    }

    const passage = samplePassageForAnalysis(text, 10000);
    const prompt = `Carefully read the exact book pages below (${body.title ?? "Study Section"}).
First detect the book's exact genre/domain (e.g., "Philosophy & Ethics", "Natural Science", "Law & Governance", "History & Society", "Economics & Policy", "Literature & Narrative", "Computer Science", "Psychology & Self-Growth").

Then produce a crystal-clear, genuinely helpful Study Pack grounded ONLY in what these specific pages actually teach:
1. "tldr": 1-2 crisp sentences capturing the central message across all these pages.
2. "concepts": 3 core concepts taught in these pages, each with a clear "summary", an authentic everyday "analogy", and "keyTerms".
3. "starterFlashcards": 3 flashcards where EVERY "explanation" (2-3 clear sentences) genuinely explains *why/how* the concept works in the lens of the detected genre (mechanism for Science, philosophical argument/meaning for Philosophy, rationale & real-world effect for Law/Economics, thematic motive for Literature).
4. "keyTakeaways": 3 to 4 of the MOST IMPORTANT THINGS LEARNED from across these pages so a reader walks away with complete clarity (never vague, never confusing, never just keyword lists):
   - "point": A clear, plain-English statement of the lesson learned (1-2 sentences, specific to these pages).
   - "whyItMatters": A thorough, crystal-clear explanation (2-3 sentences) of what it means, how the text supports it, and why it matters in this book's domain.
   - "rememberCue": A memorable 1-sentence intuition or contrast (e.g., "Think of X like Y..." or "Notice the difference between A and B...").
   - "sourcePages": Which page(s) in the excerpt this comes from if [Page N] markers are present (e.g., "Page 1" or "Pages 2–3").

Return ONLY valid JSON matching this schema:
{
  "title": "concise section title",
  "genre": "detected genre/domain",
  "tldr": "...",
  "concepts": [
    { "title": "...", "summary": "...", "analogy": "...", "keyTerms": ["..."] }
  ],
  "commonMisconception": "1-sentence common trap readers fall into on this topic",
  "starterFlashcards": [
    {
      "front": "clear recall question",
      "back": "direct concise answer",
      "conceptTag": "matching concept title",
      "genre": "detected genre/domain",
      "explanation": "2-3 sentence genre-relevant explanation",
      "memoryHook": "concise memorable hook"
    }
  ],
  "keyTakeaways": [
    {
      "point": "...",
      "whyItMatters": "...",
      "rememberCue": "...",
      "sourcePages": "Pages 1–2"
    }
  ]
}

Book Pages:
${passage}`;

    const llm = await chatWithSarvam105B({
      model: "sarvam-105b",
      messages: [
        {
          role: "system",
          content:
            "You are a master educator and domain expert. Read the provided book pages carefully and output rich, unambiguous, deeply explanatory JSON tailored to the book's exact genre. Output valid JSON only.",
        },
        { role: "user", content: prompt },
      ],
      maxTokens: 2200,
      temperature: 0.25,
      reasoningEffort: "none",
      jsonMode: true,
    }).catch((err) => {
      if (isInsufficientCreditsError(err)) return null;
      throw err;
    });

    if (!llm) {
      const heuristic = buildHeuristicStudyPack(text, body.title);
      return NextResponse.json({
        ...heuristic,
        telemetry: createTelemetry("Study Pack (402 fallback)", "sarvam-105b", startedAt, 0, "demo"),
      });
    }

    const parsed = safeParseJson<StudyPackResponse>(llm.content);
    if (!parsed) {
      throw new Error("Sarvam 105B returned an incomplete response. Please try analyzing slightly fewer pages.");
    }

    const fallback = buildHeuristicStudyPack(text, body.title);
    const resolvedGenre = parsed.genre || fallback.genre;

    const concepts: ConceptNode[] =
      parsed.concepts && parsed.concepts.length > 0
        ? parsed.concepts.slice(0, 4).map((c, i) => ({
            id: `c${i + 1}`,
            title: c.title,
            summary: c.summary,
            analogy: c.analogy,
            keyTerms: Array.isArray(c.keyTerms) ? c.keyTerms.slice(0, 5) : [],
          }))
        : fallback.concepts;

    const starterFlashcards: GeneratedFlashcardDraft[] =
      parsed.starterFlashcards && parsed.starterFlashcards.length > 0
        ? parsed.starterFlashcards.slice(0, 4).map((fc, idx) => ({
            front: fc.front,
            back: fc.back,
            genre: fc.genre || resolvedGenre,
            conceptTag: fc.conceptTag || concepts[idx]?.title || "Key Concept",
            explanation: fc.explanation || concepts[idx]?.summary || fc.back,
            memoryHook: fc.memoryHook || concepts[idx]?.title || "",
          }))
        : fallback.starterFlashcards;

    const keyTakeaways: KeyTakeaway[] =
      parsed.keyTakeaways && parsed.keyTakeaways.length > 0
        ? parsed.keyTakeaways.slice(0, 5).map((k, i) => ({
            id: `k${i + 1}`,
            point: k.point,
            whyItMatters: k.whyItMatters,
            rememberCue: k.rememberCue,
            sourcePages: k.sourcePages,
          }))
        : fallback.keyTakeaways;

    const inTok = llm.inputTokens || estimateTokenCount(prompt);
    const outTok = llm.outputTokens || estimateTokenCount(llm.content);
    const costInr = (inTok * 10 + outTok * 25) / 1_000_000;

    return NextResponse.json({
      title: body.title?.trim() || parsed.title || fallback.title,
      genre: resolvedGenre,
      tldr: parsed.tldr || fallback.tldr,
      concepts,
      commonMisconception: parsed.commonMisconception || fallback.commonMisconception,
      starterFlashcards,
      keyTakeaways,
      telemetry: createTelemetry("Study Pack Build", "sarvam-105b", startedAt, costInr, "live"),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Concept extraction failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
