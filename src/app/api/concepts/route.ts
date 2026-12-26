import { NextResponse } from "next/server";
import {
  chatWithSarvam105B,
  createTelemetry,
  estimateTokenCount,
  getSarvamApiKey,
  isInsufficientCreditsError,
  safeParseJson,
} from "@/lib/sarvam";
import type { ConceptNode, GeneratedFlashcardDraft, QuizQuestion } from "@/lib/types";

interface StudyPackResponse {
  title?: string;
  tldr?: string;
  concepts?: Array<{
    title: string;
    summary: string;
    analogy?: string;
    keyTerms?: string[];
  }>;
  commonMisconception?: string;
  starterFlashcards?: GeneratedFlashcardDraft[];
  quiz?: Array<{
    question: string;
    options: string[];
    correctIndex: number;
    explanation: string;
  }>;
}

function buildHeuristicStudyPack(text: string, titleHint?: string): {
  title: string;
  tldr: string;
  concepts: ConceptNode[];
  commonMisconception: string;
  starterFlashcards: GeneratedFlashcardDraft[];
  quiz: QuizQuestion[];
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
      const conceptTitle = words.slice(0, 3).join(" ") || `Key Idea ${idx + 1}`;
      return {
        id: `c${idx + 1}`,
        title: conceptTitle,
        summary: s.slice(0, 170),
        analogy: `Think of "${conceptTitle}" as the building block that connects the cause to its outcome in this passage.`,
        keyTerms: words,
      };
    }
  );

  const starterFlashcards: GeneratedFlashcardDraft[] = concepts.map((c) => ({
    front: `Explain "${c.title}" in simple everyday words.`,
    back: c.summary,
    memoryHook: c.keyTerms.length > 0 ? `Keywords: ${c.keyTerms.join(" · ")}` : c.title,
  }));

  const quiz: QuizQuestion[] = concepts.slice(0, 2).map((c, idx) => ({
    id: `q${idx + 1}`,
    question: `Which statement best matches "${c.title}"?`,
    options: [
      c.summary,
      "It is an unrelated side effect that plays no role.",
      "It only applies when no energy or input is present.",
      "None of the mechanisms described in the text.",
    ],
    correctIndex: 0,
    explanation: c.summary,
  }));

  return {
    title: titleHint?.trim() || "Custom Study Chapter",
    tldr: sentences[0]?.slice(0, 180) || text.slice(0, 180),
    concepts,
    commonMisconception:
      "Confusing surface definitions with the underlying cause-and-effect mechanism.",
    starterFlashcards,
    quiz,
  };
}

function samplePassageForAnalysis(text: string, maxChars = 5500): string {
  if (text.length <= maxChars) return text;
  const third = Math.floor(maxChars / 3);
  const start = text.slice(0, third);
  const midStart = Math.floor((text.length - third) / 2);
  const middle = text.slice(midStart, midStart + third);
  const end = text.slice(text.length - third);
  return `${start}\n\n[...]\n\n${middle}\n\n[...]\n\n${end}`;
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

    const prompt = `Turn this study passage into an engaging, bite-sized active-recall study pack.
Return ONLY valid JSON matching this exact schema:
{
  "title": "concise chapter title",
  "tldr": "1 punchy sentence capturing the big picture",
  "concepts": [
    {
      "title": "short concept name",
      "summary": "1-sentence core truth",
      "analogy": "1 simple everyday analogy anyone can picture",
      "keyTerms": ["term1", "term2", "term3"]
    }
  ],
  "commonMisconception": "1-sentence common trap learners fall into",
  "starterFlashcards": [
    { "front": "crisp recall question", "back": "clear concise answer", "memoryHook": "short memorable hook" }
  ],
  "quiz": [
    {
      "question": "1 crisp multiple-choice question testing understanding",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "1-sentence explanation"
    }
  ]
}
Include 3 concepts, 3 starterFlashcards, and 2 quiz questions. Keep text concise.

Passage:
${samplePassageForAnalysis(text, 5500)}`;

    const llm = await chatWithSarvam105B({
      model: "sarvam-105b",
      messages: [
        {
          role: "system",
          content: "You are a brilliant Indian educator who makes dense textbooks crystal clear. Output valid JSON only.",
        },
        { role: "user", content: prompt },
      ],
      maxTokens: 700,
      temperature: 0.25,
      reasoningEffort: "none",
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
    const fallback = buildHeuristicStudyPack(text, body.title);

    const concepts: ConceptNode[] =
      parsed?.concepts && parsed.concepts.length > 0
        ? parsed.concepts.slice(0, 4).map((c, i) => ({
            id: `c${i + 1}`,
            title: c.title,
            summary: c.summary,
            analogy: c.analogy,
            keyTerms: Array.isArray(c.keyTerms) ? c.keyTerms.slice(0, 5) : [],
          }))
        : fallback.concepts;

    const starterFlashcards: GeneratedFlashcardDraft[] =
      parsed?.starterFlashcards && parsed.starterFlashcards.length > 0
        ? parsed.starterFlashcards.slice(0, 4)
        : fallback.starterFlashcards;

    const quiz: QuizQuestion[] =
      parsed?.quiz && parsed.quiz.length > 0
        ? parsed.quiz.slice(0, 3).map((q, i) => ({
            id: `q${i + 1}`,
            question: q.question,
            options: Array.isArray(q.options) && q.options.length >= 2 ? q.options.slice(0, 4) : fallback.quiz[0].options,
            correctIndex:
              typeof q.correctIndex === "number" && q.correctIndex >= 0 && q.correctIndex < (q.options?.length ?? 4)
                ? q.correctIndex
                : 0,
            explanation: q.explanation || "Review the concept card above for the full mechanism.",
          }))
        : fallback.quiz;

    const inTok = llm.inputTokens || estimateTokenCount(prompt);
    const outTok = llm.outputTokens || estimateTokenCount(llm.content);
    const costInr = (inTok * 10 + outTok * 25) / 1_000_000;

    return NextResponse.json({
      title: body.title?.trim() || parsed?.title || fallback.title,
      tldr: parsed?.tldr || fallback.tldr,
      concepts,
      commonMisconception: parsed?.commonMisconception || fallback.commonMisconception,
      starterFlashcards,
      quiz,
      telemetry: createTelemetry("Study Pack Build", "sarvam-105b", startedAt, costInr, "live"),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Concept extraction failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
