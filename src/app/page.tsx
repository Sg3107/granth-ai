"use client";

import { useEffect, useState } from "react";
import { BookMarked, Flame, Headphones, Layers, Sparkles } from "lucide-react";
import { CommuteDeck } from "@/components/CommuteDeck";
import { ReaderPanel } from "@/components/ReaderPanel";
import { TelemetryBar } from "@/components/TelemetryBar";
import { VoiceRecallPanel } from "@/components/VoiceRecallPanel";
import { SAMPLE_CHAPTERS } from "@/lib/samples";
import { computeSm2FromPrism } from "@/lib/sm2";
import {
  bumpStreak,
  loadChapters,
  loadFlashcards,
  loadStreak,
  saveChapters,
  saveFlashcards,
  type StreakState,
} from "@/lib/storage";
import type { Chapter, Flashcard, LanguageCode, TelemetryEntry } from "@/lib/types";

export default function HomePage() {
  const [chapters, setChapters] = useState<Chapter[]>(SAMPLE_CHAPTERS);
  const [activeChapterId, setActiveChapterId] = useState<string>(SAMPLE_CHAPTERS[0].id);
  const [targetLanguage, setTargetLanguage] = useState<LanguageCode>("hi-IN");
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [streak, setStreak] = useState<StreakState>({
    days: 1,
    lastActiveDate: "",
    totalRecalls: 0,
  });
  const [telemetry, setTelemetry] = useState<TelemetryEntry[]>([]);
  const [apiConfigured, setApiConfigured] = useState(false);
  const [activeView, setActiveView] = useState<"studio" | "commute">("studio");
  const [blurForRecall, setBlurForRecall] = useState(false);

  useEffect(() => {
    const storedChapters = loadChapters();
    setChapters(storedChapters);
    setActiveChapterId(storedChapters[0]?.id ?? SAMPLE_CHAPTERS[0].id);
    setFlashcards(loadFlashcards());
    setStreak(loadStreak());

    fetch("/api/status")
      .then((r) => r.json())
      .then((d: { configured?: boolean }) => setApiConfigured(Boolean(d.configured)))
      .catch(() => setApiConfigured(false));
  }, []);

  const activeChapter =
    chapters.find((c) => c.id === activeChapterId) ?? chapters[0] ?? SAMPLE_CHAPTERS[0];

  const dueCount = flashcards.filter((c) => c.nextReviewAt <= Date.now()).length;

  const handleTelemetry = (entry: TelemetryEntry) => {
    setTelemetry((prev) => [...prev.slice(-29), entry]);
  };

  const handleUpdateChapter = (updated: Chapter) => {
    setChapters((prev) => {
      const next = prev.map((c) => (c.id === updated.id ? updated : c));
      saveChapters(next);
      return next;
    });
  };

  const handleAddChapter = (created: Chapter) => {
    setChapters((prev) => {
      const next = [created, ...prev];
      saveChapters(next);
      return next;
    });
    setActiveChapterId(created.id);
    setBlurForRecall(false);
  };

  const handleSaveFlashcards = (newCards: Flashcard[]) => {
    setFlashcards((prev) => {
      const next = [...newCards, ...prev].slice(0, 80);
      saveFlashcards(next);
      return next;
    });
  };

  const handleReviewCard = (cardId: string, remembered: boolean) => {
    setFlashcards((prev) => {
      const next = prev.map((card) => {
        if (card.id !== cardId) return card;
        const sm2 = computeSm2FromPrism(
          {
            overallStatus: remembered ? "Mastered" : "Needs Review",
            overallProbability: remembered ? 0.9 : 0.35,
            conceptResults: [],
            feynmanClarityScore: remembered ? 5 : 2,
            accuracyScore: remembered ? 5 : 2,
            gapDiagnosis: remembered ? "solid_understanding" : "omitted_key_step",
            diagnosisConfidence: 0.9,
          },
          card
        );
        return {
          ...card,
          easeFactor: sm2.easeFactor,
          intervalDays: sm2.intervalDays,
          repetitions: sm2.repetitions,
          nextReviewAt: sm2.nextReviewAt,
          lastMasteryProb: remembered ? 0.9 : 0.35,
        };
      });
      saveFlashcards(next);
      return next;
    });
  };

  const handleDeleteCard = (cardId: string) => {
    setFlashcards((prev) => {
      const next = prev.filter((c) => c.id !== cardId);
      saveFlashcards(next);
      return next;
    });
  };

  const handleRecallCompleted = () => {
    setStreak(bumpStreak());
  };

  return (
    <div className="flex min-h-screen flex-col">
      {/* Glassmorphic Studio Header */}
      <header className="sticky top-0 z-30 border-b border-[#e5ddd1]/90 bg-[#f7f4ee]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e05a1f] to-[#f58536] text-white shadow-sm">
              <BookMarked className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-xl font-bold tracking-tight text-[#171412]">
                  GranthAI
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full bg-[#fff0e8] px-2 py-0.5 text-[11px] font-bold text-[#c84d17] ring-1 ring-[#f4d0be]">
                  <Sparkles className="h-2.5 w-2.5" />
                  Smriti
                </span>
              </div>
              <p className="text-[11px] font-medium text-[#6e6459]">
                Voice & Active Recall Companion · 6-Product Sarvam AI Stack
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Streak & XP Pill */}
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#e4dcd0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2d2824] shadow-xs">
              <Flame className="h-3.5 w-3.5 text-[#e05a1f]" />
              <span>{streak.days}d streak</span>
              <span className="text-[#bfb5a8]">·</span>
              <span className="font-mono text-[#e05a1f]">{streak.totalRecalls} recalls</span>
            </div>

            {/* Studio / Commute Mode Switch */}
            <div className="flex rounded-full border border-[#dfd7cb] bg-white p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setActiveView("studio")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold transition ${
                  activeView === "studio"
                    ? "bg-[#171412] text-white shadow-xs"
                    : "text-[#5c534a] hover:text-[#171412]"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Read & Recall
              </button>
              <button
                type="button"
                onClick={() => setActiveView("commute")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold transition ${
                  activeView === "commute"
                    ? "bg-[#171412] text-white shadow-xs"
                    : "text-[#5c534a] hover:text-[#171412]"
                }`}
              >
                <Headphones className="h-3.5 w-3.5" />
                Commute Deck
                {dueCount > 0 && (
                  <span className="rounded-full bg-[#e05a1f] px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">
                    {dueCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Interactive Chapter Rail */}
        <div className="border-t border-[#ece4d8]/80 bg-white/60">
          <div className="mx-auto flex max-w-[1440px] items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-[#8a7f73]">
              Library:
            </span>
            {chapters.map((c) => {
              const isSelected = c.id === activeChapter.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setActiveChapterId(c.id);
                    setBlurForRecall(false);
                    setActiveView("studio");
                  }}
                  className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold transition ${
                    isSelected
                      ? "bg-[#171412] text-white shadow-xs"
                      : "bg-white text-[#524a42] ring-1 ring-[#e4dcd0] hover:ring-[#e05a1f]"
                  }`}
                >
                  <span className="max-w-[210px] truncate">{c.title}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                      isSelected
                        ? "bg-white/15 text-[#ff9f6e]"
                        : "bg-[#faf7f2] text-[#8a7f73]"
                    }`}
                  >
                    {c.concepts.length}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6">
        {activeView === "studio" ? (
          <div className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <ReaderPanel
                chapter={activeChapter}
                targetLanguage={targetLanguage}
                onChangeTargetLanguage={setTargetLanguage}
                onUpdateChapter={handleUpdateChapter}
                onAddChapter={handleAddChapter}
                onTelemetry={handleTelemetry}
                blurForRecall={blurForRecall}
                onToggleBlur={() => setBlurForRecall((b) => !b)}
              />
            </div>
            <div className="lg:col-span-6">
              <VoiceRecallPanel
                chapter={activeChapter}
                preferredLanguage={targetLanguage}
                onTelemetry={handleTelemetry}
                onSaveFlashcards={handleSaveFlashcards}
                onRecallCompleted={handleRecallCompleted}
                onEnableBlur={() => setBlurForRecall(true)}
              />
            </div>
          </div>
        ) : (
          <CommuteDeck
            cards={flashcards}
            preferredLanguage={targetLanguage}
            onReviewCard={handleReviewCard}
            onDeleteCard={handleDeleteCard}
            onTelemetry={handleTelemetry}
          />
        )}
      </main>

      <TelemetryBar entries={telemetry} apiConfigured={apiConfigured} />
    </div>
  );
}
