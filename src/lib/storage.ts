import { SAMPLE_CHAPTERS } from "./samples";
import type { Chapter, Flashcard } from "./types";

const CHAPTERS_KEY = "granth_ai_chapters_v1";
const CARDS_KEY = "granth_ai_flashcards_v1";
const STREAK_KEY = "granth_ai_streak_v1";

export interface StreakState {
  days: number;
  lastActiveDate: string;
  totalRecalls: number;
}

const DEFAULT_CARDS: Flashcard[] = [
  {
    id: "card-sample-1",
    chapterId: "sample-photosynthesis",
    chapterTitle: "Photosynthesis: Light Reactions & Calvin Cycle",
    language: "en-IN",
    front: "Where does the oxygen (O2) released during photosynthesis actually come from?",
    back: "It comes from water (H2O) split by sunlight during photolysis in the thylakoid membrane—not from CO2.",
    memoryHook: "Light splits H2O → O2 escapes, electrons power ATP & NADPH.",
    easeFactor: 2.5,
    intervalDays: 1,
    repetitions: 0,
    nextReviewAt: Date.now() - 60_000,
    lastMasteryProb: 0.62,
  },
  {
    id: "card-sample-2",
    chapterId: "sample-article-21",
    chapterTitle: "Article 21: Right to Life & Personal Liberty",
    language: "en-IN",
    front: "How did the Maneka Gandhi (1978) judgment transform Article 21?",
    back: "It ruled that 'procedure established by law' must be fair, just, and reasonable—bringing due process into India and linking Articles 14, 19, and 21.",
    memoryHook: "Golden Triangle: 14 (Equality) + 19 (Freedoms) + 21 (Liberty).",
    easeFactor: 2.5,
    intervalDays: 1,
    repetitions: 0,
    nextReviewAt: Date.now() - 60_000,
    lastMasteryProb: 0.58,
  },
];

export function loadChapters(): Chapter[] {
  if (typeof window === "undefined") return SAMPLE_CHAPTERS;
  try {
    const raw = window.localStorage.getItem(CHAPTERS_KEY);
    if (!raw) return SAMPLE_CHAPTERS;
    const parsed = JSON.parse(raw) as Chapter[];
    if (!Array.isArray(parsed) || parsed.length === 0) return SAMPLE_CHAPTERS;

    // Enrich any previously cached sample chapters with latest study pack & book pages
    const merged = parsed.map((chap) => {
      const freshSample = SAMPLE_CHAPTERS.find((s) => s.id === chap.id);
      if (!freshSample) return chap;
      const sampleCardsHaveExplanations = chap.starterFlashcards?.some((c) => Boolean(c.explanation));
      return {
        ...freshSample,
        ...chap,
        author: chap.author || freshSample.author,
        coverTheme: chap.coverTheme || freshSample.coverTheme,
        genre: chap.genre || freshSample.genre,
        pages: chap.pages?.length ? chap.pages : freshSample.pages,
        tldr: chap.tldr || freshSample.tldr,
        concepts: chap.concepts.some((c) => c.analogy) ? chap.concepts : freshSample.concepts,
        starterFlashcards:
          chap.starterFlashcards?.length && sampleCardsHaveExplanations
            ? chap.starterFlashcards
            : freshSample.starterFlashcards,
        keyTakeaways: chap.keyTakeaways?.length ? chap.keyTakeaways : freshSample.keyTakeaways,
      };
    });

    // Append any newly added sample books that aren't in localStorage yet
    const existingIds = new Set(merged.map((c) => c.id));
    for (const sample of SAMPLE_CHAPTERS) {
      if (!existingIds.has(sample.id)) {
        merged.push(sample);
      }
    }
    return merged;
  } catch {
    return SAMPLE_CHAPTERS;
  }
}

export function saveChapters(chapters: Chapter[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CHAPTERS_KEY, JSON.stringify(chapters));
  } catch {
    // ignore quota errors
  }
}

export function loadFlashcards(): Flashcard[] {
  if (typeof window === "undefined") return DEFAULT_CARDS;
  try {
    const raw = window.localStorage.getItem(CARDS_KEY);
    if (!raw) return DEFAULT_CARDS;
    const parsed = JSON.parse(raw) as Flashcard[];
    return Array.isArray(parsed) ? parsed : DEFAULT_CARDS;
  } catch {
    return DEFAULT_CARDS;
  }
}

export function saveFlashcards(cards: Flashcard[]): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(CARDS_KEY, JSON.stringify(cards));
  } catch {
    // ignore quota errors
  }
}

export function loadStreak(): StreakState {
  if (typeof window === "undefined") {
    return { days: 1, lastActiveDate: "", totalRecalls: 0 };
  }
  try {
    const raw = window.localStorage.getItem(STREAK_KEY);
    if (!raw) return { days: 1, lastActiveDate: "", totalRecalls: 0 };
    return JSON.parse(raw) as StreakState;
  } catch {
    return { days: 1, lastActiveDate: "", totalRecalls: 0 };
  }
}

export function bumpStreak(): StreakState {
  const today = new Date().toISOString().slice(0, 10);
  const current = loadStreak();
  const next: StreakState = {
    days: current.lastActiveDate === today ? current.days : current.lastActiveDate ? current.days + 1 : 1,
    lastActiveDate: today,
    totalRecalls: current.totalRecalls + 1,
  };
  if (typeof window !== "undefined") {
    try {
      window.localStorage.setItem(STREAK_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  }
  return next;
}
