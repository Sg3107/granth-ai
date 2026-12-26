import { NextResponse } from "next/server";
import {
  chatWithSarvam105B,
  createTelemetry,
  decideWithPrism,
  estimateTokenCount,
  getSarvamApiKey,
  isInsufficientCreditsError,
  safeParseJson,
  type PrismQuestionSpec,
} from "@/lib/sarvam";
import { deriveMasteryStatus } from "@/lib/sm2";
import type {
  ConceptNode,
  GapDiagnosis,
  GeneratedFlashcardDraft,
  LanguageCode,
  PrismAssessment,
  TelemetryEntry,
} from "@/lib/types";

interface LlmFeedbackPayload {
  strengths?: string[];
  missedPoints?: string[];
  socraticProbe?: string;
  audioRecapScript?: string;
  flashcards?: GeneratedFlashcardDraft[];
}

function buildDemoAssessment(
  transcript: string,
  concepts: ConceptNode[],
  chapterTitle: string,
  commonMisconception: string
): {
  prism: PrismAssessment;
  feedback: Required<LlmFeedbackPayload>;
} {
  const lower = transcript.toLowerCase();
  const conceptResults = concepts.map((c) => {
    const hits = c.keyTerms.filter((t) => lower.includes(t.toLowerCase())).length;
    const ratio = c.keyTerms.length > 0 ? hits / Math.min(2, c.keyTerms.length) : 0.5;
    const coveredProbability = Number(Math.min(0.95, Math.max(0.18, 0.22 + ratio * 0.7)).toFixed(2));
    return {
      conceptId: c.id,
      title: c.title,
      coveredProbability,
    };
  });

  const avg =
    conceptResults.reduce((acc, c) => acc + c.coveredProbability, 0) /
    Math.max(1, conceptResults.length);
  const overallProbability = Number(avg.toFixed(2));
  const weakConcepts = conceptResults.filter((c) => c.coveredProbability < 0.6);
  const strongConcepts = conceptResults.filter((c) => c.coveredProbability >= 0.6);

  const gapDiagnosis: GapDiagnosis =
    weakConcepts.length === 0
      ? "solid_understanding"
      : transcript.trim().split(/\s+/).length < 18
        ? "surface_buzzwords"
        : "omitted_key_step";

  const prism: PrismAssessment = {
    overallStatus: deriveMasteryStatus(overallProbability),
    overallProbability,
    conceptResults,
    feynmanClarityScore: Number(Math.min(4.8, 2.6 + overallProbability * 2.1).toFixed(1)),
    accuracyScore: Number(Math.min(4.9, 2.4 + overallProbability * 2.3).toFixed(1)),
    gapDiagnosis,
    diagnosisConfidence: 0.84,
  };

  const firstWeak = weakConcepts[0];
  const weakSource = concepts.find((c) => c.id === firstWeak?.conceptId);

  const feedback: Required<LlmFeedbackPayload> = {
    strengths:
      strongConcepts.length > 0
        ? strongConcepts.map((c) => `Clear explanation of "${c.title}" (${Math.round(c.coveredProbability * 100)}% Prism match).`)
        : ["Good start explaining the core topic in your own words."],
    missedPoints:
      weakConcepts.length > 0
        ? weakConcepts.map((c) => {
          const match = concepts.find((item) => item.id === c.conceptId);
          return `${c.title}: ${match?.summary ?? "Expand on the underlying mechanism."}`;
        })
        : [`Watch out for the common trap: ${commonMisconception}`],
    socraticProbe: weakSource
      ? `Quick rescue check: How does "${weakSource.title}" connect to the rest of ${chapterTitle}, and what happens if that step is missing?`
      : `Great grasp! To push to 100%, explain why ${commonMisconception.toLowerCase()}`,
    audioRecapScript:
      weakSource
        ? `Quick 15-second recap for ${chapterTitle}: You nailed ${strongConcepts[0]?.title ?? "the main idea"}. Just lock in one missing piece: ${weakSource.summary}`
        : `Awesome recall on ${chapterTitle}! Every core mechanism is locked in. Keep an eye on this exam trap: ${commonMisconception}`,
    flashcards: concepts.slice(0, 3).map((c) => ({
      front: `Explain "${c.title}" in simple everyday terms without jargon.`,
      back: c.summary,
      conceptTag: c.title,
      genre: "Active Recall",
      explanation: `${c.summary} Ground your answer in how this idea connects directly to the chapter's main argument or mechanism.`,
      memoryHook: `Anchor keywords: ${c.keyTerms.slice(0, 3).join(" → ") || chapterTitle}`,
    })),
  };

  return { prism, feedback };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      chapterTitle?: string;
      chapterText?: string;
      concepts?: ConceptNode[];
      commonMisconception?: string;
      transcript?: string;
      preferredLanguage?: LanguageCode;
      isRescueAttempt?: boolean;
    };

    const chapterTitle = body.chapterTitle?.trim() || "Study Chapter";
    const chapterText = body.chapterText?.trim() || "";
    const concepts = Array.isArray(body.concepts) ? body.concepts : [];
    const commonMisconception = body.commonMisconception || "Confusing terminology with mechanism.";
    const transcript = body.transcript?.trim() || "";
    const preferredLanguage = body.preferredLanguage || "en-IN";

    if (!chapterText || !transcript) {
      return NextResponse.json(
        { error: "Both chapter text and spoken recall transcript are required." },
        { status: 400 }
      );
    }

    const telemetry: TelemetryEntry[] = [];

    if (!getSarvamApiKey()) {
      const prismStart = performance.now();
      const demo = buildDemoAssessment(transcript, concepts, chapterTitle, commonMisconception);
      telemetry.push(createTelemetry("Prism Decision", "sarvam-prism", prismStart, 0, "demo"));
      telemetry.push(createTelemetry("Coach & Flashcards", "sarvam-105b", prismStart, 0, "demo"));
      return NextResponse.json({
        transcript,
        prism: demo.prism,
        ...demo.feedback,
        telemetry,
        mode: "demo",
      });
    }

    // Build structured Prism state & questions
    const prismState = JSON.stringify({
      chapter_title: chapterTitle,
      source_excerpt: chapterText.slice(0, 3000),
      expected_concepts: concepts.map((c) => ({ id: c.id, title: c.title, summary: c.summary })),
      common_misconception: commonMisconception,
      learner_spoken_recall: transcript,
    });

    const prismQuestions: Record<string, PrismQuestionSpec> = {
      overall_mastery: {
        type: "noul",
        instructions:
          "Did the learner accurately demonstrate core understanding of this chapter in their own words?",
      },
      feynman_clarity: {
        type: "score",
        instructions:
          "Rate how clearly and intuitively the learner explained the ideas in simple everyday language (even if code-mixed).",
        criteria: ["Vague", "Fragmented", "Understandable", "Clear", "Feynman Master"],
      },
      conceptual_accuracy: {
        type: "score",
        instructions: "Rate factual accuracy of the learner's explanation against the chapter.",
        criteria: ["Incorrect", "Major Gaps", "Partial", "Accurate", "Complete"],
      },
      gap_diagnosis: {
        type: "choice",
        instructions: "Classify the primary learning state of the learner's recall.",
        criteria: {
          solid_understanding: "Accurate and intuitive explanation of core mechanisms",
          omitted_key_step: "Mostly accurate but skipped an important causal step",
          factual_misconception: "Contains an explicit conceptual or factual error",
          surface_buzzwords: "Mentions keywords without explaining how they work",
        },
      },
    };

    for (const concept of concepts.slice(0, 4)) {
      prismQuestions[`concept_${concept.id}`] = {
        type: "noul",
        instructions: `Did the learner cover and accurately explain "${concept.title}" (${concept.summary})?`,
      };
    }

    const llmPrompt = `Compare the learner's spoken recall (which may be in English, an Indian language, or code-mixed Hinglish/Teluglish) against the source chapter.
Target feedback language preference: ${preferredLanguage} (if Indian language, warm conversational code-mix is welcome for socraticProbe and audioRecapScript so Bulbul TTS sounds natural).
${body.isRescueAttempt ? "This is a quick follow-up rescue answer; acknowledge improvement immediately." : ""}

Return ONLY valid JSON:
{
  "strengths": ["1-2 crisp strengths"],
  "missedPoints": ["1-2 concrete missed ideas or misconceptions"],
  "socraticProbe": "1 short, encouraging Socratic question (max 25 words) to nudge the learner on the weakest gap",
  "audioRecapScript": "A crisp 2-sentence spoken recap (max 45 words) for Bulbul TTS",
  "flashcards": [
    {
      "front": "active recall question",
      "back": "clear concise answer",
      "conceptTag": "short concept label",
      "genre": "detected book genre (e.g. Philosophy & Ethics, Natural Science, Law, History, Economics)",
      "explanation": "2-sentence genre-appropriate explanation grounded in the chapter's topic (mechanism for science, philosophical reasoning for philosophy, rationale/impact for law/history)",
      "memoryHook": "short intuition/mnemonic"
    }
  ]
}

Chapter (${chapterTitle}):
${chapterText.slice(0, 3000)}

Learner Recall:
${transcript}`;

    const prismStart = performance.now();
    const prismPromise = decideWithPrism({
      state: prismState,
      questions: prismQuestions,
    })
      .then((res) => ({
        ok: true as const,
        res,
        telemetry: createTelemetry(
          "Prism Decision",
          "sarvam-prism",
          prismStart,
          (estimateTokenCount(prismState) * 4) / 1_000_000,
          "live"
        ),
      }))
      .catch(() => ({
        ok: false as const,
        res: null,
        telemetry: createTelemetry("Prism Fallback", "sarvam-prism-fallback", prismStart, 0, "demo"),
      }));

    const llmStart = performance.now();
    const llmPromise = chatWithSarvam105B({
      model: "sarvam-105b",
      messages: [
        {
          role: "system",
          content:
            "You are Smriti, an encouraging Feynman active-recall tutor fluent in Indian languages and code-mixed speech. Output valid JSON only.",
        },
        { role: "user", content: llmPrompt },
      ],
      maxTokens: 500,
      temperature: 0.3,
      reasoningEffort: "none",
    })
      .then((res) => {
        const inTok = res.inputTokens || estimateTokenCount(llmPrompt);
        const outTok = res.outputTokens || estimateTokenCount(res.content);
        return {
          ok: true as const,
          res,
          telemetry: createTelemetry(
            "Coach & Flashcards",
            "sarvam-105b",
            llmStart,
            (inTok * 10 + outTok * 25) / 1_000_000,
            "live"
          ),
        };
      })
      .catch((err) => {
        if (isInsufficientCreditsError(err)) {
          return {
            ok: false as const,
            res: null,
            telemetry: createTelemetry(
              "Coach (402 fallback)",
              "sarvam-105b",
              llmStart,
              0,
              "demo"
            ),
          };
        }
        throw err;
      });

    const [prismOut, llmOut] = await Promise.all([prismPromise, llmPromise]);
    telemetry.push(prismOut.telemetry, llmOut.telemetry);

    const demoFallback = buildDemoAssessment(transcript, concepts, chapterTitle, commonMisconception);

    let prism: PrismAssessment;
    if (prismOut.ok && prismOut.res) {
      const ans = prismOut.res.answers;
      const overallProbRaw =
        ans.overall_mastery?.type === "noul" ? ans.overall_mastery.noul : 0.6;
      // Prism score returns 0-indexed expected level [0..4] for 5 criteria -> shift to [1..5]
      const clarityScore =
        ans.feynman_clarity?.type === "score"
          ? Math.min(5, Math.max(1, ans.feynman_clarity.score + 1))
          : 3.2;
      const accuracyScore =
        ans.conceptual_accuracy?.type === "score"
          ? Math.min(5, Math.max(1, ans.conceptual_accuracy.score + 1))
          : 3.2;
      const gapDiag =
        ans.gap_diagnosis?.type === "choice"
          ? (ans.gap_diagnosis.choice as GapDiagnosis)
          : "omitted_key_step";
      const diagConf =
        ans.gap_diagnosis?.type === "choice" ? ans.gap_diagnosis.confidence : 0.7;

      const conceptResults = concepts.slice(0, 4).map((c) => {
        const key = `concept_${c.id}`;
        const entry = ans[key];
        const prob = entry?.type === "noul" ? entry.noul : overallProbRaw;
        return {
          conceptId: c.id,
          title: c.title,
          coveredProbability: Number(prob.toFixed(2)),
        };
      });

      prism = {
        overallStatus: deriveMasteryStatus(overallProbRaw),
        overallProbability: Number(overallProbRaw.toFixed(2)),
        conceptResults,
        feynmanClarityScore: Number(clarityScore.toFixed(1)),
        accuracyScore: Number(accuracyScore.toFixed(1)),
        gapDiagnosis: gapDiag,
        diagnosisConfidence: Number(diagConf.toFixed(2)),
      };
    } else {
      prism = demoFallback.prism;
    }

    const parsedLlm =
      llmOut.ok && llmOut.res ? safeParseJson<LlmFeedbackPayload>(llmOut.res.content) : null;
    const overallMode = prismOut.ok && llmOut.ok ? "live" : "demo";

    return NextResponse.json({
      transcript,
      prism,
      strengths: parsedLlm?.strengths?.length ? parsedLlm.strengths : demoFallback.feedback.strengths,
      missedPoints: parsedLlm?.missedPoints?.length
        ? parsedLlm.missedPoints
        : demoFallback.feedback.missedPoints,
      socraticProbe: parsedLlm?.socraticProbe || demoFallback.feedback.socraticProbe,
      audioRecapScript: parsedLlm?.audioRecapScript || demoFallback.feedback.audioRecapScript,
      flashcards:
        parsedLlm?.flashcards && parsedLlm.flashcards.length > 0
          ? parsedLlm.flashcards.slice(0, 4)
          : demoFallback.feedback.flashcards,
      telemetry,
      mode: overallMode,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Recall grading failed";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
