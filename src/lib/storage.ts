import type { Chapter, Flashcard } from "./types";

const CHAPTERS_KEY = "granth_ai_chapters_v1";
const CARDS_KEY = "granth_ai_flashcards_v1";
const STREAK_KEY = "granth_ai_streak_v1";

export interface StreakState {
  days: number;
  lastActiveDate: string;
  totalRecalls: number;
}

export function loadChapters(): Chapter[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CHAPTERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Chapter[];
    return Array.isArray(parsed) ? parsed.filter((c) => !c.id.startsWith("sample-")) : [];
  } catch {
    return [];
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
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(CARDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Flashcard[];
    return Array.isArray(parsed)
      ? parsed.filter((c) => !c.chapterId.startsWith("sample-") && !c.id.startsWith("card-sample-"))
      : [];
  } catch {
    return [];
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
