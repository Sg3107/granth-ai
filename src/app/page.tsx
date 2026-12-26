"use client";

import { useCallback, useEffect, useState } from "react";
import { BookMarked, BookOpen, Flame, Layers, Sparkles } from "lucide-react";
import { BookReaderView } from "@/components/BookReaderView";
import { ReaderPanel } from "@/components/ReaderPanel";
import { StudyStudioPanel } from "@/components/StudyStudioPanel";
import { TelemetryBar } from "@/components/TelemetryBar";
import {
  deletePdfFileFromIdb,
  loadBooksFromIdb,
  loadCardsFromIdb,
  saveBooksToIdb,
  saveCardsToIdb,
} from "@/lib/idb";
import { computeSm2FromPrism } from "@/lib/sm2";
import {
  bumpStreak,
  loadStreak,
  type StreakState,
} from "@/lib/storage";
import type {
  Chapter,
  Flashcard,
  GeneratedFlashcardDraft,
  LanguageCode,
  TelemetryEntry,
} from "@/lib/types";

export default function HomePage() {
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [activeChapterId, setActiveChapterId] = useState<string>("");
  const [targetLanguage, setTargetLanguage] = useState<LanguageCode>("hi-IN");
  const [flashcards, setFlashcards] = useState<Flashcard[]>([]);
  const [streak, setStreak] = useState<StreakState>({
    days: 1,
    lastActiveDate: "",
    totalRecalls: 0,
  });
  const [telemetry, setTelemetry] = useState<TelemetryEntry[]>([]);
  const [apiConfigured, setApiConfigured] = useState(false);
  const [workspaceMode, setWorkspaceMode] = useState<"books" | "studio">("books");
  const [blurForRecall, setBlurForRecall] = useState(false);

  useEffect(() => {
    void loadBooksFromIdb().then((storedBooks) => {
      setChapters(storedBooks);
      setActiveChapterId(storedBooks[0]?.id ?? "");
    });
    void loadCardsFromIdb().then((storedCards) => {
      setFlashcards(storedCards);
    });
    setStreak(loadStreak());

    fetch("/api/status")
      .then((r) => r.json())
      .then((d: { configured?: boolean }) => setApiConfigured(Boolean(d.configured)))
      .catch(() => setApiConfigured(false));
  }, []);

  const activeChapter =
    chapters.find((c) => c.id === activeChapterId) ?? chapters[0] ?? null;

  const handleTelemetry = (entry: TelemetryEntry) => {
    setTelemetry((prev) => [...prev.slice(-29), entry]);
  };

  const handleUpdateChapter = (updated: Chapter) => {
    setChapters((prev) => {
      const next = prev.map((c) => (c.id === updated.id ? updated : c));
      void saveBooksToIdb(next);
      return next;
    });
  };

  const handleAddChapter = (created: Chapter) => {
    setChapters((prev) => {
      const next = [created, ...prev];
      void saveBooksToIdb(next);
      return next;
    });
    setActiveChapterId(created.id);
    setBlurForRecall(false);
  };

  const handleDeleteBook = (bookId: string) => {
    void deletePdfFileFromIdb(bookId);
    setChapters((prev) => {
      const next = prev.filter((c) => c.id !== bookId);
      void saveBooksToIdb(next);
      if (activeChapterId === bookId) {
        setActiveChapterId(next[0]?.id ?? "");
      }
      return next;
    });
    setFlashcards((prev) => {
      const next = prev.filter((c) => c.chapterId !== bookId);
      void saveCardsToIdb(next);
      return next;
    });
  };

  const handleSaveFlashcards = (newCards: Flashcard[]) => {
    setFlashcards((prev) => {
      const next = [...newCards, ...prev].slice(0, 80);
      void saveCardsToIdb(next);
      return next;
    });
  };

  const handleAddStarterCards = (chap: Chapter, drafts: GeneratedFlashcardDraft[]) => {
    const scheduled: Flashcard[] = drafts.map((d, idx) => ({
      id: `fc-${chap.id}-${Date.now()}-${idx}`,
      chapterId: chap.id,
      chapterTitle: chap.title,
      language: targetLanguage,
      front: d.front,
      back: d.back,
      explanation: d.explanation,
      conceptTag: d.conceptTag,
      genre: d.genre || chap.genre,
      memoryHook: d.memoryHook,
      easeFactor: 2.5,
      intervalDays: 1,
      repetitions: 0,
      nextReviewAt: Date.now() - 1000,
      lastMasteryProb: 0.7,
    }));
    setFlashcards((prev) => {
      const others = prev.filter((c) => c.chapterId !== chap.id);
      const next = [...scheduled, ...others].slice(0, 80);
      void saveCardsToIdb(next);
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
      void saveCardsToIdb(next);
      return next;
    });
  };

  const handleDeleteCard = (cardId: string) => {
    setFlashcards((prev) => {
      const next = prev.filter((c) => c.id !== cardId);
      void saveCardsToIdb(next);
      return next;
    });
  };

  const handleRecallCompleted = () => {
    setStreak(bumpStreak());
  };

  const enableBlur = useCallback(() => setBlurForRecall(true), []);
  const disableBlur = useCallback(() => setBlurForRecall(false), []);

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden">
      {/* Subtle Ambient Library Dust Motes & Reading Lamp Glow */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="animate-lamp-glow absolute -top-28 left-1/4 h-72 w-96 rounded-full bg-[#e05a1f]/8 blur-3xl" />
        <div className="animate-lamp-glow absolute -top-24 right-1/4 h-64 w-80 rounded-full bg-[#c9973b]/10 blur-3xl [animation-delay:1.8s]" />
        <span className="animate-mote absolute top-28 left-[12%] h-1.5 w-1.5 rounded-full bg-[#d98c3f]/40" />
        <span className="animate-mote absolute top-52 right-[16%] h-2 w-2 rounded-full bg-[#e05a1f]/25 [animation-delay:1.4s]" />
        <span className="animate-mote absolute bottom-32 left-[24%] h-1.5 w-1.5 rounded-full bg-[#c9973b]/35 [animation-delay:2.6s]" />
      </div>

      {/* Literary Atelier Header */}
      <header className="sticky top-0 z-30 border-b border-[#e2d6c5]/90 bg-[#f6f0e6]/88 backdrop-blur-md shadow-[0_4px_24px_-12px_rgba(32,22,14,0.12)]">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3.5">
            <div className="animate-book-breath relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#8c3111] via-[#d9531e] to-[#e98c38] text-[#fffaf2] shadow-[0_8px_18px_-6px_rgba(217,83,30,0.55)] ring-1 ring-[#f6d0a4]/40">
              <BookMarked className="h-5 w-5" />
              <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-[#f5c26b] ring-2 ring-[#f6f0e6]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-xl font-bold tracking-tight text-[#1b1612] sm:text-[22px]">
                  GranthAI
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#edd0b0] bg-gradient-to-r from-[#fff4e6] to-[#fff9f2] px-2.5 py-0.5 text-[11px] font-bold text-[#a94012] shadow-2xs">
                  <Sparkles className="h-2.5 w-2.5 text-[#d9531e]" />
                  Smriti Sanctuary
                </span>
              </div>
              <p className="text-[11px] font-medium text-[#6d6054]">
                For Every Book Lover · 3D Open-Book Reader · Cards · Key Takeaways · Voice Recall
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex rounded-full border border-[#dfd2c0] bg-[#fffdf9]/90 p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setWorkspaceMode("books")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all duration-200 ${
                  workspaceMode === "books"
                    ? "bg-gradient-to-r from-[#241b15] to-[#3a2c22] text-[#fffaf2] shadow-sm"
                    : "text-[#61554a] hover:text-[#1b1612]"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 text-[#f08b49]" />
                Book Shelf &amp; Reader
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode("studio")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all duration-200 ${
                  workspaceMode === "studio"
                    ? "bg-gradient-to-r from-[#241b15] to-[#3a2c22] text-[#fffaf2] shadow-sm"
                    : "text-[#61554a] hover:text-[#1b1612]"
                }`}
              >
                <Layers className="h-3.5 w-3.5 text-[#f08b49]" />
                Study &amp; Recall Studio
              </button>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full border border-[#e3d5c3] bg-[#fffdf9] px-3.5 py-1.5 text-xs font-semibold text-[#2d251e] shadow-xs">
              <Flame className="animate-flame h-3.5 w-3.5 text-[#d9531e]" />
              <span>{streak.days}d reading streak</span>
              <span className="text-[#c5b8a7]">·</span>
              <span className="font-mono font-bold text-[#c24514]">{streak.totalRecalls} recalls</span>
            </div>
          </div>
        </div>

        {/* Quick Library Pill Rail (shown in Study Studio when user has books) */}
        {workspaceMode === "studio" && chapters.length > 0 && activeChapter && (
          <div className="border-t border-[#e8dccb]/80 bg-[#fffaf3]/75">
            <div className="mx-auto flex max-w-[1440px] items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-[#8c7d6e]">
                Volume:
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
                    }}
                    className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold transition-all duration-200 ${
                      isSelected
                        ? "bg-[#231a14] text-[#fffaf2] shadow-xs"
                        : "bg-white text-[#52483e] ring-1 ring-[#e2d6c5] hover:-translate-y-0.5 hover:ring-[#d9531e]"
                    }`}
                  >
                    <span className="max-w-[220px] truncate">{c.title}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        isSelected
                          ? "bg-white/15 text-[#ffaa78]"
                          : "bg-[#f8f3eb] text-[#8a7d6f]"
                      }`}
                    >
                      {c.concepts.length}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6">
        {workspaceMode === "books" ? (
          <BookReaderView
            books={chapters}
            activeBookId={activeChapter?.id ?? ""}
            targetLanguage={targetLanguage}
            onChangeTargetLanguage={setTargetLanguage}
            onSelectBook={(id) => {
              setActiveChapterId(id);
              setBlurForRecall(false);
            }}
            onAddBook={handleAddChapter}
            onUpdateBook={handleUpdateChapter}
            onDeleteBook={handleDeleteBook}
            onOpenStudyStudio={(bookId) => {
              setActiveChapterId(bookId);
              setWorkspaceMode("studio");
            }}
            onAddStarterCards={handleAddStarterCards}
            onTelemetry={handleTelemetry}
          />
        ) : !activeChapter ? (
          <div className="animate-book-bloom mx-auto mt-10 max-w-lg rounded-3xl border border-[#e3d6c5] bg-gradient-to-b from-[#fffdf9] to-[#f8f1e6] p-8 text-center shadow-sm">
            <div className="animate-book-breath mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#fff0e6] to-[#fde0cc] text-[#d9531e] ring-1 ring-[#f2cdb4]">
              <BookOpen className="h-7 w-7" />
            </div>
            <h2 className="font-serif text-2xl font-bold text-[#1b1612]">
              Your Study Desk Awaits a Book
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#6b5f54]">
              Place a PDF book or study notes onto your Bookshelf first, read pages at your own pace, and open any section here for cards, key takeaways, and voice recall.
            </p>
            <button
              type="button"
              onClick={() => setWorkspaceMode("books")}
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#d9531e] to-[#c44212] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:-translate-y-0.5"
            >
              Visit Your Bookshelf →
            </button>
          </div>
        ) : (
          <div className="animate-book-bloom grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <ReaderPanel
                chapter={activeChapter}
                targetLanguage={targetLanguage}
                onChangeTargetLanguage={setTargetLanguage}
                onUpdateChapter={handleUpdateChapter}
                onTelemetry={handleTelemetry}
                blurForRecall={blurForRecall}
                onToggleBlur={() => setBlurForRecall((b) => !b)}
                onAddStarterCards={handleAddStarterCards}
              />
            </div>
            <div className="lg:col-span-6">
              <StudyStudioPanel
                chapter={activeChapter}
                preferredLanguage={targetLanguage}
                allFlashcards={flashcards}
                onTelemetry={handleTelemetry}
                onSaveFlashcards={handleSaveFlashcards}
                onReviewCard={handleReviewCard}
                onDeleteCard={handleDeleteCard}
                onRecallCompleted={handleRecallCompleted}
                onEnableBlur={enableBlur}
                onDisableBlur={disableBlur}
              />
            </div>
          </div>
        )}
      </main>

      <TelemetryBar entries={telemetry} apiConfigured={apiConfigured} />
    </div>
  );
}
