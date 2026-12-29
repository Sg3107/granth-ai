"use client";

import { useCallback, useEffect, useState } from "react";
import { BookMarked, BookOpen, Flame, Layers, Moon, Sparkles, Sun } from "lucide-react";
import { BookReaderView } from "@/components/BookReaderView";
import { ReaderPanel } from "@/components/ReaderPanel";
import { StudyStudioPanel } from "@/components/StudyStudioPanel";
import { TelemetryBar } from "@/components/TelemetryBar";
import {
  deletePdfFileFromIdb,
  loadBooksFromIdb,
  loadCardsFromIdb,
  markBuiltinDeleted,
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
  const [darkMode, setDarkMode] = useState(false);

  useEffect(() => {
    setDarkMode(document.documentElement.classList.contains("dark"));
  }, []);

  const toggleTheme = () => {
    setDarkMode((prev) => {
      const next = !prev;
      document.documentElement.classList.toggle("dark", next);
      try {
        localStorage.setItem("granthai_theme", next ? "dark" : "light");
      } catch {
        // ignore storage restrictions
      }
      return next;
    });
  };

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
    markBuiltinDeleted(bookId);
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

  // Lazy-hydrate full page arrays for pre-bundled library books (keeps initial bundle fast)
  useEffect(() => {
    if (!activeChapter?.pagesJsonUrl || (activeChapter.pages && activeChapter.pages.length > 0)) {
      return;
    }
    let cancelled = false;
    const url = activeChapter.pagesJsonUrl;
    const bookId = activeChapter.id;

    fetch(url)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { pageCount?: number; pages?: string[] } | null) => {
        if (cancelled || !data?.pages?.length) return;
        setChapters((prev) => {
          const next = prev.map((c) =>
            c.id === bookId && (!c.pages || c.pages.length === 0)
              ? {
                  ...c,
                  pages: data.pages,
                  pageCountHint: data.pageCount ?? data.pages!.length,
                }
              : c
          );
          void saveBooksToIdb(next);
          return next;
        });
      })
      .catch(() => {
        // Ignore transient offline fetch errors cleanly
      });

    return () => {
      cancelled = true;
    };
  }, [activeChapter?.id, activeChapter?.pagesJsonUrl, activeChapter?.pages]);

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-hidden">
      {/* Subtle Dynamic Ambient Orbs */}
      <div className="pointer-events-none fixed inset-0 -z-10 overflow-hidden" aria-hidden="true">
        <div className="animate-aurora absolute -top-28 left-1/5 h-80 w-96 rounded-full bg-[#5b4bff]/10 blur-3xl" />
        <div className="animate-aurora absolute -top-20 right-1/5 h-72 w-80 rounded-full bg-[#ff5a2f]/10 blur-3xl [animation-delay:2.2s]" />
        <span className="animate-mote absolute top-32 left-[10%] h-1.5 w-1.5 rounded-full bg-[#5b4bff]/40" />
        <span className="animate-mote absolute top-56 right-[14%] h-2 w-2 rounded-full bg-[#ff5a2f]/35 [animation-delay:1.4s]" />
        <span className="animate-mote absolute bottom-32 left-[22%] h-1.5 w-1.5 rounded-full bg-emerald-500/35 [animation-delay:2.6s]" />
      </div>

      {/* Modern Frosted Glass Header */}
      <header className="sticky top-0 z-30 border-b border-[#e3e0f0]/90 bg-[#f6f5fb]/85 backdrop-blur-xl shadow-[0_6px_26px_-14px_rgba(17,18,38,0.12)] transition-colors dark:border-[#26284a] dark:bg-[#0c0d1e]/85">
        <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3.5">
            <div className="animate-book-breath relative flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5b4bff] via-[#7c3aed] to-[#ff5a2f] text-white shadow-[0_10px_22px_-6px_rgba(91,75,255,0.45)] ring-1 ring-white/40">
              <BookMarked className="h-5 w-5" />
              <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-emerald-400 ring-2 ring-[#f6f5fb] dark:ring-[#0c0d1e]" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-serif text-xl font-bold tracking-tight text-[#111226] dark:text-white sm:text-[22px]">
                  GranthAI
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-[#d6d0ff] bg-gradient-to-r from-[#f3f1ff] to-[#fff4ef] px-2.5 py-0.5 text-[11px] font-bold text-[#4f3fe0] shadow-2xs dark:border-[#3e3b7a] dark:from-[#1f1d45] dark:to-[#2b1a29] dark:text-[#c7c0ff]">
                  <Sparkles className="h-2.5 w-2.5 text-[#ff5a2f]" />
                  Smriti
                </span>
              </div>
              <p className="text-[11px] font-medium text-[#5d5f78] dark:text-[#9fa2c4]">
                Interactive 3D Bookshelf · Smart Cards · Key Takeaways · Voice Recall
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex rounded-full border border-[#dcd9ec] bg-white/95 p-1 shadow-xs dark:border-[#2c2e54] dark:bg-[#141630]">
              <button
                type="button"
                onClick={() => setWorkspaceMode("books")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all duration-200 ${
                  workspaceMode === "books"
                    ? "bg-gradient-to-r from-[#111226] to-[#282852] text-white shadow-sm dark:from-[#5b4bff] dark:to-[#7c3aed]"
                    : "text-[#5d5f78] hover:text-[#111226] dark:text-[#a4a7c8] dark:hover:text-white"
                }`}
              >
                <BookOpen className="h-3.5 w-3.5 text-[#ff7a45]" />
                Book Shelf &amp; Reader
              </button>
              <button
                type="button"
                onClick={() => setWorkspaceMode("studio")}
                className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-bold transition-all duration-200 ${
                  workspaceMode === "studio"
                    ? "bg-gradient-to-r from-[#111226] to-[#282852] text-white shadow-sm dark:from-[#5b4bff] dark:to-[#7c3aed]"
                    : "text-[#5d5f78] hover:text-[#111226] dark:text-[#a4a7c8] dark:hover:text-white"
                }`}
              >
                <Layers className="h-3.5 w-3.5 text-[#a78bfa]" />
                Study &amp; Recall Studio
              </button>
            </div>

            <div className="inline-flex items-center gap-2 rounded-full border border-[#e3e0f0] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#111226] shadow-xs dark:border-[#2c2e54] dark:bg-[#141630] dark:text-[#f1f2fc]">
              <Flame className="animate-flame h-3.5 w-3.5 text-[#ff5a2f]" />
              <span>{streak.days}d streak</span>
              <span className="text-[#cbc7dd] dark:text-[#3d406b]">·</span>
              <span className="font-mono font-bold text-[#5b4bff] dark:text-[#a78bfa]">{streak.totalRecalls} recalls</span>
            </div>

            {/* Light / Dark Mode Switch */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
              title={darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dcd9ec] bg-white px-3.5 py-1.5 text-xs font-bold text-[#111226] shadow-xs transition hover:-translate-y-0.5 hover:border-[#5b4bff] dark:border-[#2c2e54] dark:bg-[#141630] dark:text-[#f1f2fc] dark:hover:border-[#a78bfa]"
            >
              {darkMode ? (
                <>
                  <Sun className="h-3.5 w-3.5 text-amber-400" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5 text-[#5b4bff]" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Quick Library Pill Rail (shown in Study Studio when user has books) */}
        {workspaceMode === "studio" && chapters.length > 0 && activeChapter && (
          <div className="border-t border-[#e7e5f3] bg-white/75 dark:border-[#242645] dark:bg-[#101227]/80">
            <div className="mx-auto flex max-w-[1440px] items-center gap-2 overflow-x-auto px-4 py-2 sm:px-6">
              <span className="shrink-0 text-[10px] font-bold uppercase tracking-widest text-[#7c7e98] dark:text-[#9094ba]">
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
                    className={`inline-flex shrink-0 items-center gap-2 rounded-full px-3 py-1 text-xs font-semibold transition-all duration-200 ${
                      isSelected
                        ? "bg-[#111226] text-white shadow-xs dark:bg-[#5b4bff]"
                        : "bg-white text-[#4b4d66] ring-1 ring-[#e2dff0] hover:-translate-y-0.5 hover:ring-[#5b4bff] dark:bg-[#171936] dark:text-[#cbd0ed] dark:ring-[#2e3058]"
                    }`}
                  >
                    <span className="max-w-[220px] truncate">{c.title}</span>
                    <span
                      className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ${
                        isSelected
                          ? "bg-white/15 text-[#ff9c70]"
                          : "bg-[#f5f4fb] text-[#7c7e98] dark:bg-[#23254a] dark:text-[#a4a8cc]"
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
          <div className="animate-book-bloom mx-auto mt-10 max-w-lg rounded-3xl border border-[#e3e0f0] bg-white p-8 text-center shadow-sm dark:border-[#2a2c4f] dark:bg-[#121428]">
            <div className="animate-book-breath mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5b4bff] to-[#ff5a2f] text-white shadow-md">
              <BookOpen className="h-7 w-7" />
            </div>
            <h2 className="font-serif text-2xl font-bold text-[#111226] dark:text-white">
              No Uploaded Books Yet
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#5d5f78] dark:text-[#9fa2c4]">
              Upload a PDF book or study notes on the Home page first, then open any page range here for concept cards, key takeaways, and voice recall.
            </p>
            <button
              type="button"
              onClick={() => setWorkspaceMode("books")}
              className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#ff5a2f] to-[#ff7d47] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:-translate-y-0.5"
            >
              Go to Bookshelf &amp; Upload Book →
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
