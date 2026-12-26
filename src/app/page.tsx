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
                3D Bookshelf & Page-Turn Reader · Cards · Key Takeaways · Voice Recall
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex rounded-full border border-[#dfd7cb] bg-white p-1 shadow-xs">
              <button
                type="button"
                onClick={() => setWorkspaceMode("books")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  workspaceMode === "books"
                    ? "bg-[#171412] text-white shadow-xs"
                    : "text-[#5c534a] hover:text-[#171412]"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 text-[#ff8b52]" />
                Book Shelf & Reader
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode("studio")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition ${
                  workspaceMode === "studio"
                    ? "bg-[#171412] text-white shadow-xs"
                    : "text-[#5c534a] hover:text-[#171412]"
                }`}
              >
                <Layers className="h-3.5 w-3.5 text-[#ff8b52]" />
                Study & Recall Studio
              </button>
            </div>

            <div className="inline-flex items-center gap-1.5 rounded-full border border-[#e4dcd0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#2d2824] shadow-xs">
              <Flame className="h-3.5 w-3.5 text-[#e05a1f]" />
              <span>{streak.days}d streak</span>
              <span className="text-[#bfb5a8]">·</span>
              <span className="font-mono text-[#e05a1f]">{streak.totalRecalls} recalls</span>
            </div>
          </div>
        </div>

        {/* Quick Library Pill Rail (shown in Study Studio when user has books) */}
        {workspaceMode === "studio" && chapters.length > 0 && activeChapter && (
          <div className="border-t border-[#ece4d8]/80 bg-white/60">
            <div className="mx-auto flex max-w-[1440px] items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
              <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-[#8a7f73]">
                Book:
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
                    className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold transition ${
                      isSelected
                        ? "bg-[#171412] text-white shadow-xs"
                        : "bg-white text-[#524a42] ring-1 ring-[#e4dcd0] hover:ring-[#e05a1f]"
                    }`}
                  >
                    <span className="max-w-[220px] truncate">{c.title}</span>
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
          <div className="mx-auto mt-10 max-w-lg rounded-3xl border border-[#e4dcd0] bg-white p-8 text-center shadow-xs">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff0e8] text-[#e05a1f]">
              <BookOpen className="h-6 w-6" />
            </div>
            <h2 className="font-serif text-xl font-bold text-[#171412]">No Uploaded Books Yet</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#665e56]">
              Upload a PDF book or notes on your home Bookshelf first, then analyze any page range here.
            </p>
            <button
              type="button"
              onClick={() => setWorkspaceMode("books")}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#e05a1f] px-5 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#c84d17]"
            >
              Go to Bookshelf &amp; Upload Book →
            </button>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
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
