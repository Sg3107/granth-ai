import { BUILTIN_BOOKS, BUILTIN_STARTER_CARDS } from "./builtin-books";
import { loadChapters as loadLegacyChapters, loadFlashcards as loadLegacyCards } from "./storage";
import type { Chapter, Flashcard } from "./types";

const DB_NAME = "granth_ai_idb_v1";
const DB_VERSION = 2;
const BOOKS_STORE = "books";
const CARDS_STORE = "flashcards";
const PDF_STORE = "pdf_files";
const DELETED_BUILTINS_KEY = "granth_ai_deleted_builtins_v1";

function getDeletedBuiltinIds(): Set<string> {
  if (typeof window === "undefined") return new Set();
  try {
    const raw = window.localStorage.getItem(DELETED_BUILTINS_KEY);
    if (!raw) return new Set();
    const arr = JSON.parse(raw) as string[];
    return new Set(Array.isArray(arr) ? arr : []);
  } catch {
    return new Set();
  }
}

export function markBuiltinDeleted(bookId: string): void {
  if (typeof window === "undefined" || !bookId.startsWith("builtin-")) return;
  try {
    const set = getDeletedBuiltinIds();
    set.add(bookId);
    window.localStorage.setItem(DELETED_BUILTINS_KEY, JSON.stringify([...set]));
  } catch {
    // ignore storage errors
  }
}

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

function mergeBuiltins(existing: Chapter[]): { merged: Chapter[]; changed: boolean } {
  const deleted = getDeletedBuiltinIds();
  const byId = new Map(existing.map((b) => [b.id, b]));
  let changed = false;

  for (const builtin of BUILTIN_BOOKS) {
    if (!byId.has(builtin.id) && !deleted.has(builtin.id)) {
      byId.set(builtin.id, builtin);
      changed = true;
    }
  }

  const merged = [...byId.values()].sort((a, b) => b.createdAt - a.createdAt);
  return { merged, changed };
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

    const filtered = books.filter((b) => !b.id.startsWith("sample-"));
    const base = filtered.length > 0 ? filtered : loadLegacyChapters();
    const { merged, changed } = mergeBuiltins(base);

    if (books.length !== filtered.length || changed || (filtered.length === 0 && merged.length > 0)) {
      await saveBooksToIdb(merged);
    }
    return merged;
  } catch {
    return mergeBuiltins(loadLegacyChapters()).merged;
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

function mergeBuiltinCards(existing: Flashcard[]): { merged: Flashcard[]; changed: boolean } {
  const deleted = getDeletedBuiltinIds();
  const chaptersWithCards = new Set(existing.map((c) => c.chapterId));
  const toAdd = BUILTIN_STARTER_CARDS.filter(
    (card) => !deleted.has(card.chapterId) && !chaptersWithCards.has(card.chapterId)
  );
  if (toAdd.length === 0) return { merged: existing, changed: false };
  return { merged: [...existing, ...toAdd], changed: true };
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
    const cleaned = cards.filter(
      (c) => !c.chapterId.startsWith("sample-") && !c.id.startsWith("card-sample-")
    );
    const base = cleaned.length > 0 ? cleaned : loadLegacyCards();
    const { merged, changed } = mergeBuiltinCards(base);

    if (cards.length !== cleaned.length || changed) {
      await saveCardsToIdb(merged);
    }
    return merged;
  } catch {
    return mergeBuiltinCards(loadLegacyCards()).merged;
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
    // Fallback ignored cleanly
  }
}
