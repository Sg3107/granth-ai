"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Loader2,
  MessageCircleQuestion,
  Mic,
  RotateCw,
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
  embedded?: boolean;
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

const IDLE_BARS = [18, 28, 20, 40, 26, 36, 22, 46, 30, 38, 24, 34, 20, 42, 26, 32, 22, 36, 24, 18];

export function VoiceRecallPanel({
  embedded = false,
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
  const [flippedPreview, setFlippedPreview] = useState<Record<number, boolean>>({});
  const [waveBars, setWaveBars] = useState<number[]>(IDLE_BARS);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  useEffect(() => {
    setResult(null);
    setTranscript("");
    setRescueMode(false);
    setCardsSavedCount(null);
    setNextIntervalLabel(null);
    setFlippedPreview({});
    setError(null);
  }, [chapter.id]);

  const stopAudioMeter = () => {
    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    setWaveBars(IDLE_BARS);
  };

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      stopAudioMeter();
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
    stopAudioMeter();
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

      // Real-time Web Audio API waveform meter
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        audioCtxRef.current = ctx;
        const src = ctx.createMediaStreamSource(stream);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        src.connect(analyser);
        const freqData = new Uint8Array(analyser.frequencyBinCount);

        const tick = () => {
          analyser.getByteFrequencyData(freqData);
          const bars: number[] = [];
          for (let i = 0; i < 20; i++) {
            const val = freqData[i % freqData.length] ?? 0;
            bars.push(Math.max(14, Math.min(100, Math.round((val / 255) * 100))));
          }
          setWaveBars(bars);
          animFrameRef.current = requestAnimationFrame(tick);
        };
        animFrameRef.current = requestAnimationFrame(tick);
      } catch {
        // Waveform optional if AudioContext unavailable
      }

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
            stopRecording();
            return 28;
          }
          return sec + 1;
        });
      }, 1000);
    } catch {
      setError("Microphone unavailable — click 'Load Hinglish Demo' or type below.");
    }
  };

  const handleGrade = async () => {
    if (!transcript.trim()) {
      setError("Speak or enter your summary first before grading.");
      return;
    }
    setGrading(true);
    setError(null);
    setFlippedPreview({});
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

      const sm2 = computeSm2FromPrism(data.prism);
      const scheduledCards: Flashcard[] = (data.flashcards || []).map((draft, idx) => ({
        id: `fc-${chapter.id}-${Date.now()}-${idx}`,
        chapterId: chapter.id,
        chapterTitle: chapter.title,
        language: preferredLanguage,
        front: draft.front,
        back: draft.back,
        explanation: draft.explanation,
        conceptTag: draft.conceptTag,
        genre: draft.genre || chapter.genre,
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

  const masteryPct = result ? Math.round(result.prism.overallProbability * 100) : 0;
  const ringRadius = 36;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - (result ? result.prism.overallProbability : 0));

  const statusColors =
    result?.prism.overallStatus === "Mastered"
      ? { badge: "bg-emerald-100 text-emerald-800 border-emerald-200", stroke: "#10b981" }
      : result?.prism.overallStatus === "Needs Review"
        ? { badge: "bg-amber-100 text-amber-800 border-amber-200", stroke: "#f59e0b" }
        : { badge: "bg-red-100 text-red-800 border-red-200", stroke: "#ef4444" };

  return (
    <section
      className={
        embedded
          ? "flex flex-col"
          : "flex flex-col overflow-hidden rounded-3xl border border-[#e4dcd0] bg-white shadow-[0_10px_35px_-15px_rgba(23,20,18,0.08)]"
      }
    >
      {/* Header */}
      {!embedded && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efe8de] bg-gradient-to-r from-[#fffaf5] to-white px-5 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#171412] text-white shadow-sm">
              <Mic className="h-5 w-5 text-[#ff8b52]" />
            </div>
            <div>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#e05a1f]">
                Step 2 · Feynman Voice Studio
              </span>
              <h2 className="font-serif text-lg font-bold leading-snug text-[#171412]">
                Speak & Get Calibrated Scoring
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={loadSampleRecall}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#e4dcd0] bg-[#faf7f2] px-3 py-1.5 text-xs font-semibold text-[#524a42] transition hover:border-[#e05a1f] hover:text-[#e05a1f]"
          >
            <Sparkles className="h-3.5 w-3.5 text-[#e05a1f]" />
            Load Hinglish Demo
          </button>
        </div>
      )}

      {/* Studio Recorder Card */}
      <div className="p-5">
        {embedded && (
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold text-[#524a42] dark:text-[#cbd0ed]">
              Speak what you understood in your own words (Hinglish / Teluglish / English)
            </p>
            <button
              type="button"
              onClick={loadSampleRecall}
              className="inline-flex items-center gap-1 rounded-xl border border-[#e4dcd0] bg-[#faf7f2] px-2.5 py-1 text-[11px] font-semibold text-[#524a42] hover:border-[#e05a1f] hover:text-[#e05a1f] dark:border-[#2e3159] dark:bg-[#191b38] dark:text-[#cbd0ed]"
            >
              <Sparkles className="h-3 w-3 text-[#e05a1f]" />
              Hinglish Demo
            </button>
          </div>
        )}
        <div className="rounded-2xl border border-[#e3e0f0] bg-gradient-to-br from-[#f8f7ff] via-white to-[#fff5f0] p-4 shadow-2xs dark:border-[#2a2c4f] dark:from-[#171936] dark:via-[#121428] dark:to-[#221626]">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <div className="flex items-center gap-4">
              {/* Tactile Pulsing Mic Orb */}
              <div className="relative flex items-center justify-center">
                {recording && (
                  <span className="animate-pulse-ring absolute h-16 w-16 rounded-full bg-red-500/40" />
                )}
                <button
                  type="button"
                  onClick={() => (recording ? stopRecording() : void startRecording(false))}
                  disabled={transcribing}
                  className={`relative z-10 flex h-14 w-14 shrink-0 items-center justify-center rounded-full text-white shadow-md transition active:scale-95 ${
                    recording
                      ? "bg-red-600 ring-4 ring-red-200"
                      : "bg-gradient-to-br from-[#ff5a2f] to-[#ff7d47] hover:brightness-105"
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
              </div>

              <div>
                <div className="flex items-center gap-2">
                  <p className="text-sm font-bold text-[#171412] dark:text-white">
                    {recording
                      ? `Recording · 00:${String(recordingSeconds).padStart(2, "0")} / 00:28`
                      : transcribing
                        ? "Saaras v4 transcribing..."
                        : "Tap Mic & Explain in Your Own Words"}
                  </p>
                  {recording && (
                    <span className="inline-flex h-2 w-2 rounded-full bg-red-600 animate-pulse" />
                  )}
                </div>
                <p className="mt-0.5 text-xs text-[#665e56] dark:text-[#9fa2c4]">
                  English, Hindi, Telugu, or Hinglish/Teluglish (`saaras:v4` codemix)
                </p>

                {/* Live 20-bar audio waveform */}
                <div className="mt-2.5 flex h-6 items-end gap-1">
                  {waveBars.map((h, i) => (
                    <span
                      key={i}
                      style={{ height: `${recording ? h : Math.round(h * 0.45)}%` }}
                      className={`w-1 rounded-full transition-all duration-75 ${
                        recording ? "bg-[#e05a1f]" : "bg-[#d9cfc2]"
                      }`}
                    />
                  ))}
                </div>
              </div>
            </div>

            <button
              type="button"
              disabled={grading || transcribing || !transcript.trim()}
              onClick={() => void handleGrade()}
              className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#111226] to-[#282952] px-5 py-3 text-xs font-bold text-white shadow-sm transition hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-40 sm:w-auto"
            >
              {grading ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Zap className="h-4 w-4 text-[#ff8b52]" />
              )}
              {grading ? "Scoring with Prism..." : "Grade Recall"}
            </button>
          </div>
        </div>

        <textarea
          rows={3}
          value={transcript}
          onChange={(e) => setTranscript(e.target.value)}
          placeholder="Your spoken summary appears here—or type/edit Hinglish directly to test Prism scoring..."
          className="mt-3 w-full rounded-2xl border border-[#e4dcd0] bg-[#fcfaf7] p-3.5 text-sm leading-relaxed text-[#171412] outline-none transition focus:border-[#e05a1f] focus:bg-white dark:border-[#2e3159] dark:bg-[#0e1022] dark:text-white dark:focus:bg-[#141630]"
        />

        {error && (
          <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-red-600">
            <AlertTriangle className="h-3.5 w-3.5" />
            {error}
          </p>
        )}

        {/* Animated Prism Scorecard & Socratic Coach */}
        {result && (
          <div className="animate-fade-up mt-5 space-y-4">
            {/* Radial Gauge + Per-Concept Bars */}
            <div className="rounded-3xl border border-[#e4dcd0] bg-gradient-to-br from-[#faf7f2] to-white p-5 dark:border-[#2a2c4f] dark:from-[#171936] dark:to-[#121428]">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-center gap-4">
                  {/* SVG Radial Mastery Ring */}
                  <div className="relative flex h-24 w-24 shrink-0 items-center justify-center">
                    <svg className="h-24 w-24 -rotate-90" viewBox="0 0 88 88">
                      <circle
                        cx="44"
                        cy="44"
                        r={ringRadius}
                        stroke="#e9e2d8"
                        strokeWidth="8"
                        fill="none"
                      />
                      <circle
                        cx="44"
                        cy="44"
                        r={ringRadius}
                        stroke={statusColors.stroke}
                        strokeWidth="8"
                        strokeLinecap="round"
                        fill="none"
                        strokeDasharray={ringCircumference}
                        strokeDashoffset={ringOffset}
                        className="transition-all duration-700 ease-out"
                      />
                    </svg>
                    <div className="absolute text-center">
                      <p className="font-mono text-lg font-extrabold text-[#171412] dark:text-white">
                        {masteryPct}%
                      </p>
                      <p className="text-[9px] font-bold uppercase tracking-wider text-[#7a7167] dark:text-[#9fa2c4]">
                        Prism
                      </p>
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center gap-1.5">
                      <Award className="h-4 w-4 text-[#e05a1f]" />
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#7e7368]">
                        Calibrated Recall Score
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-0.5 text-xs font-bold ${statusColors.badge}`}
                      >
                        {result.prism.overallStatus}
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-semibold text-[#e05a1f] ring-1 ring-[#e4dcd0]">
                        {DIAGNOSIS_LABELS[result.prism.gapDiagnosis] ?? result.prism.gapDiagnosis}
                      </span>
                    </div>
                    <div className="mt-2.5 flex flex-wrap gap-2 text-xs">
                      <span className="rounded-lg bg-white px-2.5 py-1 font-mono font-semibold text-[#171412] ring-1 ring-[#e4dcd0]">
                        Clarity {result.prism.feynmanClarityScore}/5
                      </span>
                      <span className="rounded-lg bg-white px-2.5 py-1 font-mono font-semibold text-[#171412] ring-1 ring-[#e4dcd0]">
                        Accuracy {result.prism.accuracyScore}/5
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Concept Breakdown */}
              <div className="mt-4 space-y-2.5 border-t border-[#ece4d8] pt-4">
                {result.prism.conceptResults.map((c) => {
                  const pct = Math.round(c.coveredProbability * 100);
                  const barColor =
                    pct >= 75 ? "bg-emerald-500" : pct >= 45 ? "bg-amber-500" : "bg-red-500";
                  return (
                    <div key={c.conceptId}>
                      <div className="mb-1 flex items-center justify-between text-xs">
                        <span className="font-semibold text-[#2d2824]">{c.title}</span>
                        <span className="font-mono font-bold text-[#524a42]">{pct}%</span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#e9e2d8]">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${barColor}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Strengths & Gaps */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4" /> What You Nailed
                </p>
                <ul className="space-y-1 text-xs leading-relaxed text-emerald-950">
                  {result.strengths.map((s, i) => (
                    <li key={i}>• {s}</li>
                  ))}
                </ul>
              </div>

              <div className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4">
                <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-amber-900">
                  <AlertTriangle className="h-4 w-4" /> Gaps & Traps
                </p>
                <ul className="space-y-1 text-xs leading-relaxed text-amber-950">
                  {result.missedPoints.map((m, i) => (
                    <li key={i}>• {m}</li>
                  ))}
                </ul>
              </div>
            </div>

            {/* Interactive Socratic Rescue Coach */}
            <div className="rounded-2xl border border-[#f2d0be] bg-gradient-to-r from-[#fff6f1] to-[#fffaf7] p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-[#e05a1f] text-white">
                    <MessageCircleQuestion className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#b84210]">
                      Socratic Rescue Probe
                    </p>
                    <p className="mt-1 text-sm font-semibold leading-snug text-[#171412]">
                      {result.socraticProbe}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handlePlayAudio("hint", result.socraticProbe)}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#e6c3b1] bg-white px-3 py-1.5 text-xs font-semibold text-[#b84210] transition hover:bg-[#fff0e8]"
                  >
                    <Volume2 className="h-3.5 w-3.5" />
                    {speakingAudio === "hint" ? "Stop" : "Hear Hint"}
                  </button>
                  <button
                    type="button"
                    onClick={() => (recording ? stopRecording() : void startRecording(true))}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#e05a1f] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#c84d17]"
                  >
                    {recording ? <Square className="h-3 w-3 fill-current" /> : <Send className="h-3 w-3" />}
                    {recording ? "Finish Rescue" : "Speak Rescue"}
                  </button>
                </div>
              </div>
            </div>

            {/* Interactive Flip Preview of Generated Flashcards + Audio Recap */}
            <div className="rounded-2xl border border-[#e4dcd0] bg-[#faf7f2] p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#171412]">
                    {cardsSavedCount
                      ? `${cardsSavedCount} Flashcards Scheduled (${nextIntervalLabel})`
                      : "Generated Active-Recall Cards"}
                  </p>
                  <p className="text-[11px] text-[#665e56]">
                    Click any card to flip · Ready in Commute Deck
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handlePlayAudio("recap", result.audioRecapScript)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfd7cb] bg-white px-3 py-1.5 text-xs font-semibold text-[#171412] transition hover:border-[#e05a1f]"
                >
                  <Volume2 className="h-3.5 w-3.5 text-[#e05a1f]" />
                  {speakingAudio === "recap" ? "Stop Recap" : "Play 15s Recap"}
                </button>
              </div>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {(result.flashcards ?? []).slice(0, 2).map((fc, idx) => {
                  const flipped = Boolean(flippedPreview[idx]);
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() =>
                        setFlippedPreview((prev) => ({ ...prev, [idx]: !prev[idx] }))
                      }
                      className={`group rounded-xl border p-3 text-left transition ${
                        flipped
                          ? "border-[#e05a1f] bg-[#fff7f2]"
                          : "border-[#e4dcd0] bg-white hover:border-[#e05a1f]/60"
                      }`}
                    >
                      <div className="mb-1 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#8a7f73]">
                        <span>
                          {flipped ? "Answer & Explanation" : fc.genre || chapter.genre || "Question"}
                        </span>
                        <RotateCw className="h-3 w-3 text-[#e05a1f]" />
                      </div>
                      {flipped ? (
                        <div className="space-y-1.5 text-xs text-[#171412]">
                          <p className="font-semibold">{fc.back}</p>
                          {fc.explanation && (
                            <p className="rounded-lg bg-white p-2 text-[11px] leading-relaxed text-[#4a423b] ring-1 ring-[#f3d4c4]">
                              {fc.explanation}
                            </p>
                          )}
                          <p className="font-semibold text-[#e05a1f]">Hook: {fc.memoryHook}</p>
                        </div>
                      ) : (
                        <p className="font-serif text-xs font-semibold leading-snug text-[#171412]">
                          {fc.front}
                        </p>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
