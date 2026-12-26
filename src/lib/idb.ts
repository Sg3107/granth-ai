import { SAMPLE_CHAPTERS } from "./samples";
import { loadChapters as loadLegacyChapters, loadFlashcards as loadLegacyCards } from "./storage";
import type { Chapter, Flashcard } from "./types";

const DB_NAME = "granth_ai_idb_v1";
const DB_VERSION = 2;
const BOOKS_STORE = "books";
const CARDS_STORE = "flashcards";
const PDF_STORE = "pdf_files";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || !("indexedDB" in window)) {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(BOOKS_STORE)) {
        db.createObjectStore(BOOKS_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(CARDS_STORE)) {
        db.createObjectStore(CARDS_STORE, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(PDF_STORE)) {
        db.createObjectStore(PDF_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB"));
  });
}

function mergeWithSamples(books: Chapter[]): Chapter[] {
  const merged = books.map((chap) => {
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

  const existingIds = new Set(merged.map((c) => c.id));
  for (const sample of SAMPLE_CHAPTERS) {
    if (!existingIds.has(sample.id)) merged.push(sample);
  }
  return merged.sort((a, b) => b.createdAt - a.createdAt);
}

export async function loadBooksFromIdb(): Promise<Chapter[]> {
  try {
    const db = await openDb();
    const books = await new Promise<Chapter[]>((resolve, reject) => {
      const tx = db.transaction(BOOKS_STORE, "readonly");
      const req = tx.objectStore(BOOKS_STORE).getAll();
      req.onsuccess = () => resolve((req.result as Chapter[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    if (books.length > 0) {
      return mergeWithSamples(books);
    }
    const legacy = loadLegacyChapters();
    await saveBooksToIdb(legacy);
    return legacy;
  } catch {
    return loadLegacyChapters();
  }
}

export async function saveBooksToIdb(books: Chapter[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(BOOKS_STORE, "readwrite");
      const store = tx.objectStore(BOOKS_STORE);
      store.clear();
      for (const b of books) store.put(b);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Fallback ignored cleanly
  }
}

export async function savePdfFileToIdb(bookId: string, file: Blob): Promise<void> {
  try {
    const buffer = await file.arrayBuffer();
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PDF_STORE, "readwrite");
      tx.objectStore(PDF_STORE).put(
        { buffer, type: file.type || "application/pdf" },
        bookId
      );
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function loadPdfFileFromIdb(bookId: string): Promise<Blob | null> {
  try {
    const db = await openDb();
    const record = await new Promise<{ buffer: ArrayBuffer; type?: string } | null>(
      (resolve, reject) => {
        const tx = db.transaction(PDF_STORE, "readonly");
        const req = tx.objectStore(PDF_STORE).get(bookId);
        req.onsuccess = () =>
          resolve((req.result as { buffer: ArrayBuffer; type?: string } | undefined) ?? null);
        req.onerror = () => reject(req.error);
      }
    );
    if (!record?.buffer) return null;
    return new Blob([record.buffer], { type: record.type || "application/pdf" });
  } catch {
    return null;
  }
}

export async function deletePdfFileFromIdb(bookId: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(PDF_STORE, "readwrite");
      tx.objectStore(PDF_STORE).delete(bookId);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}

export async function loadCardsFromIdb(): Promise<Flashcard[]> {
  try {
    const db = await openDb();
    const cards = await new Promise<Flashcard[]>((resolve, reject) => {
      const tx = db.transaction(CARDS_STORE, "readonly");
      const req = tx.objectStore(CARDS_STORE).getAll();
      req.onsuccess = () => resolve((req.result as Flashcard[]) ?? []);
      req.onerror = () => reject(req.error);
    });
    if (cards.length > 0) return cards;
    const legacy = loadLegacyCards();
    await saveCardsToIdb(legacy);
    return legacy;
  } catch {
    return loadLegacyCards();
  }
}

export async function saveCardsToIdb(cards: Flashcard[]): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(CARDS_STORE, "readwrite");
      const store = tx.objectStore(CARDS_STORE);
      store.clear();
      for (const c of cards) store.put(c);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
}
