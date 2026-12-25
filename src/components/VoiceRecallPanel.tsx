"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Loader2,
  MessageCircleQuestion,
  Mic,
  Send,
  Sparkles,
  Square,
  Volume2,
  Zap,
} from "lucide-react";
import { speakTextWithBulbul, stopAllAudio } from "@/lib/audio";
import { computeSm2FromPrism, formatIntervalLabel } from "@/lib/sm2";
import type {
  Chapter,
  Flashcard,
  LanguageCode,
  RecallAttemptResult,
  TelemetryEntry,
} from "@/lib/types";

interface VoiceRecallPanelProps {
  chapter: Chapter;
  preferredLanguage: LanguageCode;
  onTelemetry: (entry: TelemetryEntry) => void;
  onSaveFlashcards: (cards: Flashcard[]) => void;
  onRecallCompleted: () => void;
  onEnableBlur: () => void;
}

const SAMPLE_RECALL_BY_CHAPTER: Record<string, string> = {
  "sample-photosynthesis":
    "Basically photosynthesis mein plant sunlight use karke chloroplast ke andar energy banata hai. First step light reaction hota hai thylakoid mein jahan sunlight water ko split karti hai — isko photolysis bolte hain — aur usse oxygen release hoti hai along with ATP and NADPH. Second step Calvin cycle stroma mein hota hai, jahan RuBisCO enzyme ATP aur NADPH use karke CO2 ko glucose mein convert karta hai.",
  "sample-article-21":
    "Article 21 bolta hai ki kisi bhi person ki life ya personal liberty sirf procedure established by law se hi li ja sakti hai. Pehle Gopalan case mein sirf executive action par check tha, but 1978 Maneka Gandhi judgment ne bola ki procedure fair, just aur reasonable hona chahiye — matlab due process. Aur Golden Triangle matlab Articles 14, 19, aur 21 connected hain, aur life means living with dignity including privacy.",
  "sample-handwritten-notes":
    "Ebbinghaus forgetting curve dikhata hai ki passive reading ke 24 se 48 hours ke andar hum mostly sab bhool jaate hain. Isliye active recall aur Feynman technique best hai — jab hum plain simple words mein bolke samjhate hain, toh turant pata chalta hai kahan jargon ke peeche gap chhupa hai. Spaced repetition mein hum bhoolne se just pehle revise karte hain.",
};

const DIAGNOSIS_LABELS: Record<string, string> = {
  solid_understanding: "Solid Intuition",
  omitted_key_step: "Omitted Key Step",
  factual_misconception: "Misconception Detected",
  surface_buzzwords: "Surface Buzzwords",
};

export function VoiceRecallPanel({
  chapter,
  preferredLanguage,
  onTelemetry,
  onSaveFlashcards,
  onRecallCompleted,
  onEnableBlur,
}: VoiceRecallPanelProps) {
  const [recording, setRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [transcribing, setTranscribing] = useState(false);
  const [grading, setGrading] = useState(false);
  const [speakingAudio, setSpeakingAudio] = useState<"hint" | "recap" | null>(null);
  const [transcript, setTranscript] = useState("");
  const [result, setResult] = useState<RecallAttemptResult | null>(null);
  const [rescueMode, setRescueMode] = useState(false);
  const [cardsSavedCount, setCardsSavedCount] = useState<number | null>(null);
  const [nextIntervalLabel, setNextIntervalLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // Reset attempt state when switching chapters
  useEffect(() => {
    setResult(null);
    setTranscript("");
    setRescueMode(false);
    setCardsSavedCount(null);
    setNextIntervalLabel(null);
    setError(null);
  }, [chapter.id]);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    setRecording(false);
  };

  const transcribeBlob = async (blob: Blob, appendMode: boolean) => {
    setTranscribing(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", blob, "recall.webm");
      form.append("mode", "codemix");

      const res = await fetch("/api/transcribe", {
        method: "POST",
        body: form,
      });
      const data = (await res.json()) as {
        transcript?: string;
        telemetry?: TelemetryEntry;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Transcription failed");
      if (data.telemetry) onTelemetry(data.telemetry);

      const spoken = data.transcript ?? "";
      setTranscript((prev) => (appendMode && prev.trim() ? `${prev.trim()} ${spoken}` : spoken));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not transcribe audio");
    } finally {
      setTranscribing(false);
    }
  };

  const startRecording = async (isRescue = false) => {
    setError(null);
    onEnableBlur();
    setRescueMode(isRescue);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || "audio/webm" });
        void transcribeBlob(blob, isRescue);
      };

      recorder.start();
      setRecording(true);
      setRecordingSeconds(0);

      timerRef.current = setInterval(() => {
        setRecordingSeconds((sec) => {
          if (sec >= 27) {
            // Keep safely under Saaras v4 30s REST limit
            stopRecording();
            return 28;
          }
          return sec + 1;
        });
      }, 1000);
    } catch {
      setError("Microphone access unavailable. You can still type or load a Hinglish sample below.");
    }
  };

  const handleGrade = async () => {
    if (!transcript.trim()) {
      setError("Speak or enter your summary first before grading.");
      return;
    }
    setGrading(true);
    setError(null);
    try {
      const res = await fetch("/api/grade", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chapterTitle: chapter.title,
          chapterText: chapter.originalText,
          concepts: chapter.concepts,
          commonMisconception: chapter.commonMisconception,
          transcript: transcript.trim(),
          preferredLanguage,
          isRescueAttempt: rescueMode,
        }),
      });

      const data = (await res.json()) as RecallAttemptResult & { error?: string };
      if (!res.ok) throw new Error(data.error || "Grading failed");

      data.telemetry?.forEach((t) => onTelemetry(t));
      setResult(data);
      setRescueMode(false);
      onRecallCompleted();

      // Convert generated flashcards into SM-2 scheduled cards driven by Prism probability
      const sm2 = computeSm2FromPrism(data.prism);
      const scheduledCards: Flashcard[] = (data.flashcards || []).map((draft, idx) => ({
        id: `fc-${chapter.id}-${Date.now()}-${idx}`,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        language: preferredLanguage,
        front: draft.front,
        back: draft.back,
        memoryHook: draft.memoryHook,
        easeFactor: sm2.easeFactor,
        intervalDays: sm2.intervalDays,
        repetitions: sm2.repetitions,
        nextReviewAt: sm2.nextReviewAt,
        lastMasteryProb: data.prism.overallProbability,
      }));
      if (scheduledCards.length > 0) {
        onSaveFlashcards(scheduledCards);
        setCardsSavedCount(scheduledCards.length);
        setNextIntervalLabel(formatIntervalLabel(sm2.intervalDays));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to grade recall");
    } finally {
      setGrading(false);
    }
  };

  const handlePlayAudio = async (which: "hint" | "recap", text: string) => {
    if (speakingAudio === which) {
      stopAllAudio();
      setSpeakingAudio(null);
      return;
    }
    setSpeakingAudio(which);
    try {
      await speakTextWithBulbul({
        text,
        targetLanguageCode: preferredLanguage,
        onTelemetry,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Bulbul audio playback failed");
    } finally {
      setSpeakingAudio(null);
    }
  };

  const loadSampleRecall = () => {
    const sample =
      SAMPLE_RECALL_BY_CHAPTER[chapter.id] ||
      `Basically ${chapter.title} explains ${chapter.concepts.map((c) => c.title).join(", ")}.`;
    setTranscript(sample);
    setError(null);
  };

  const statusBadgeClass =
    result?.prism.overallStatus === "Mastered"
      ? "bg-emerald-100 text-emerald-800 border-emerald-200"
      : result?.prism.overallStatus === "Needs Review"
        ? "bg-amber-100 text-amber-800 border-amber-200"
        : "bg-red-100 text-red-800 border-red-200";

  return (
    <section className="flex flex-col rounded-2xl border border-[#e6dfd5] bg-white shadow-xs">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eee7dd] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff1ea] text-[#d95d24]">
            <Mic className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8a7f73]">
              Step 2 · Feynman Voice Recall & Prism Grading
            </p>
            <h2 className="font-serif text-lg font-semibold leading-tight text-[#1a1715]">
              Explain What You Understood
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={loadSampleRecall}
          className="rounded-lg border border-[#e6dfd5] bg-[#faf7f2] px-2.5 py-1.5 text-xs font-medium text-[#5c534a] transition hover:bg-[#f2ece3]"
        >
          Load Hinglish Demo
        </button>
      </div>

      {/* Mic & Transcript Area */}
      <div className="p-5">
        <div className="flex flex-col items-center justify-between gap-4 rounded-xl border border-[#eee7dd] bg-[#fcf9f4] p-4 sm:flex-row">
          <div className="flex items-center gap-3.5">
            <button
              type="button"
              onClick={() => (recording ? stopRecording() : void startRecording(false))}
              disabled={transcribing}
              className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white shadow-sm transition ${
                recording
                  ? "bg-red-600 ring-4 ring-red-200"
                  : "bg-[#d95d24] hover:bg-[#bf4e1a]"
              } disabled:opacity-60`}
            >
              {recording ? (
                <Square className="h-5 w-5 fill-current" />
              ) : transcribing ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Mic className="h-6 w-6" />
              )}
            </button>

            <div>
              <p className="text-sm font-semibold text-[#1a1715]">
                {recording
                  ? `Listening... 00:${String(recordingSeconds).padStart(2, "0")} / 00:28`
                  : transcribing
                    ? "Transcribing via Saaras v4 (codemix)..."
                    : "Speak Your Summary (English / Hindi / Teluglish)"}
              </p>
              <p className="mt-0.5 text-xs text-[#6f665d]">
                Saaras v4 preserves code-mixed technical terms natively without mangling scripts.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={grading || transcribing || !transcript.trim()}
            onClick={() => void handleGrade()}
            className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1a1715] px-4 py-2.5 text-xs font-semibold text-white transition hover:bg-[#312b27] disabled:cursor-not-allowed disabled:opacity-45 sm:w-auto"
          >
            {grading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Zap className="h-3.5 w-3.5 text-[#ff8b52]" />
            )}
            {grading ? "Scoring with Prism..." : "Grade Recall"}
          </button>
        </div>

        <textarea
          rows={3}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Your spoken summary appears here (or type/edit Hinglish directly to test Prism scoring)..."
          className="mt-3 w-full rounded-xl border border-[#e6dfd5] bg-white p-3 text-sm leading-relaxed text-[#1a1715] outline-none focus:border-[#d95d24]"
        />

        {error && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-600">
            <AlertTriangle className="h-3.5 w-3.5" />
            {error}
          </p>
        )}

        {/* Prism Scorecard & Socratic Coach */}
        {result && (
          <div className="mt-5 space-y-4">
            {/* Top Animated Prism Mastery Card */}
            <div className="rounded-2xl border border-[#e6dfd5] bg-[#faf7f2] p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Award className="h-5 w-5 text-[#d95d24]" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#7e7368]">
                      Sarvam Prism Calibrated Decision
                    </p>
                    <div className="mt-0.5 flex items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${statusBadgeClass}`}
                      >
                        {result.prism.overallStatus}
                      </span>
                      <span className="font-mono text-sm font-bold text-[#1a1715]">
                        {Math.round(result.prism.overallProbability * 100)}% mastery confidence
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <div className="rounded-lg border border-[#e6dfd5] bg-white px-2.5 py-1.5 text-center">
                    <p className="text-[10px] uppercase text-[#8a7f73]">Feynman Clarity</p>
                    <p className="font-mono font-bold text-[#1a1715]">
                      {result.prism.feynmanClarityScore}/5
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#e6dfd5] bg-white px-2.5 py-1.5 text-center">
                    <p className="text-[10px] uppercase text-[#8a7f73]">Accuracy</p>
                    <p className="font-mono font-bold text-[#1a1715]">
                      {result.prism.accuracyScore}/5
                    </p>
                  </div>
                  <div className="rounded-lg border border-[#e6dfd5] bg-white px-2.5 py-1.5 text-center">
                    <p className="text-[10px] uppercase text-[#8a7f73]">Diagnosis</p>
                    <p className="font-semibold text-[#d95d24]">
                      {DIAGNOSIS_LABELS[result.prism.gapDiagnosis] ?? result.prism.gapDiagnosis}
                    </p>
                  </div>
                </div>
              </div>

              {/* Per-concept probability bars */}
              <div className="mt-4 space-y-2">
                {result.prism.conceptResults.map((c) => {
                  const pct = Math.round(c.coveredProbability * 100);
                  const barColor =
                    pct >= 75 ? "bg-emerald-600" : pct >= 45 ? "bg-amber-500" : "bg-red-500";
                  return (
                    <div key={c.conceptId}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-medium text-[#2d2824]">{c.title}</span>
                        <span className="font-mono text-[#5e554c]">{pct}%</span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-[#e9e2d8]">
                        <div
                          className={`h-full rounded-full transition-all duration-500 ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Strengths & Missed Gaps */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" /> What You Nailed
                </p>
                <ul className="space-y-1 text-xs leading-relaxed text-emerald-950">
                  {result.strengths.map((s, i) => (
                    <li key={i}>• {s}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5" /> Gaps & Traps
                </p>
                <ul className="space-y-1 text-xs leading-relaxed text-amber-950">
                  {result.missedPoints.map((m, i) => (
                    <li key={i}>• {m}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Socratic Rescue Probe */}
            <div className="rounded-xl border border-[#f3d4c4] bg-[#fff7f3] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <MessageCircleQuestion className="mt-0.5 h-4 w-4 shrink-0 text-[#d95d24]" />
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-[#b84614]">
                      Socratic Rescue Probe (Sarvam 105B + Bulbul v4)
                    </p>
                    <p className="mt-1 text-sm font-medium text-[#1a1715]">
                      {result.socraticProbe}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePlayAudio("hint", result.socraticProbe)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#e6c3b1] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#b84614] hover:bg-[#fff1ea]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    {speakingAudio === "hint" ? "Stop" : "Hear Hint"}
                  </button>
                  <button
                    type="button"
                    onClick={() => (recording ? stopRecording() : void startRecording(true))}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#d95d24] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#bf4e1a]"
                  >
                    {recording ? <Square className="h-3 w-3 fill-current" /> : <Send className="h-3 w-3" />}
                    {recording ? "Finish Rescue" : "Speak Rescue Answer"}
                  </button>
                </div>
              </div>
            </div>

            {/* Bulbul Audio Recap + Flashcards Saved */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#e6dfd5] bg-white p-3.5">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-4 w-4 text-[#d95d24]" />
                <div className="text-xs">
                  <p className="font-semibold text-[#1a1715]">
                    {cardsSavedCount
                      ? `${cardsSavedCount} Flashcards Scheduled (${nextIntervalLabel})`
                      : "Audio Recap Ready"}
                  </p>
                  <p className="text-[#6d6359]">{result.audioRecapScript}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => void handlePlayAudio("recap", result.audioRecapScript)}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#dfd7cb] bg-[#faf7f2] px-3 py-1.5 text-xs font-semibold text-[#1a1715] hover:border-[#d95d24]"
              >
                <Volume2 className="h-3.5 w-3.5 text-[#d95d24]" />
                {speakingAudio === "recap" ? "Stop Recap" : "Play 15s Recap"}
              </button>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
