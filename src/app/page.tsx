"use client";

import { useEffect, useState } from "react";
import { BookMarked, Flame, Headphones, Layers } from "lucide-react";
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

  // Hydrate persisted local chapters, flashcards, streak & live API status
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
      {/* Top Studio Header */}
      <header className="sticky top-0 z-20 border-b border-[#e6dfd5] bg-[#faf7f2]/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#d95d24] text-white shadow-xs">
              <BookMarked className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-xl font-bold tracking-tight text-[#1a1715]">
                  GranthAI
                </h1>
                <span className="rounded-md bg-[#fff1ea] px-1.5 py-0.5 text-[11px] font-semibold text-[#b84614]">
                  Smriti
                </span>
              </div>
              <p className="text-[11px] text-[#6d6359]">
                Document AI · Mayura · Saaras v4 · Sarvam 105B · Prism · Bulbul v4 Flash
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Chapter Switcher */}
            <select
              value={activeChapter.id}
              onChange={(e) => {
                setActiveChapterId(e.target.value);
                setBlurForRecall(false);
              }}
              className="max-w-[260px] truncate rounded-xl border border-[#dfd7cb] bg-white px-3 py-1.5 text-xs font-medium text-[#1a1715] outline-none focus:border-[#d95d24]"
            >
              {chapters.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>

            {/* Streak Badge */}
            <div className="inline-flex items-center gap-1.5 rounded-xl border border-[#e6dfd5] bg-white px-3 py-1.5 text-xs font-medium text-[#2d2824]">
              <Flame className="h-3.5 w-3.5 text-[#d95d24]" />
              <span>{streak.days}d streak</span>
              <span className="text-[#a59b8f]">·</span>
              <span>{streak.totalRecalls} recalls</span>
            </div>

            {/* Studio / Commute Mode Switch */}
            <div className="flex rounded-xl border border-[#dfd7cb] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setActiveView("studio")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  activeView === "studio"
                    ? "bg-[#1a1715] text-white"
                    : "text-[#5c534a] hover:text-[#1a1715]"
                }`}
              >
                <Layers className="h-3.5 w-3.5" />
                Read & Recall
              </button>
              <button
                type="button"
                onClick={() => setActiveView("commute")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold transition ${
                  activeView === "commute"
                    ? "bg-[#1a1715] text-white"
                    : "text-[#5c534a] hover:text-[#1a1715]"
                }`}
              >
                <Headphones className="h-3.5 w-3.5" />
                Commute Deck
                {dueCount > 0 && (
                  <span className="rounded-full bg-[#d95d24] px-1.5 py-0.2 text-[10px] text-white">
                    {dueCount}
                  </span>
                )}
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6">
        {activeView === "studio" ? (
          <div className="grid gap-5 lg:grid-cols-12">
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
