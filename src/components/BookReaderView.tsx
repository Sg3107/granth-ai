"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Feather,
  FileUp,
  Languages,
  Library,
  Loader2,
  Moon,
  Plus,
  Search,
  Sparkles,
  Square,
  Sun,
  Trash2,
  Volume2,
  X,
} from "lucide-react";
import { PdfBookSpread } from "@/components/PdfBookSpread";
import { speakTextWithBulbul, stopAllAudio } from "@/lib/audio";
import { loadPdfFileFromIdb, savePdfFileToIdb } from "@/lib/idb";
import {
  SUPPORTED_LANGUAGES,
  type Chapter,
  type GeneratedFlashcardDraft,
  type KeyTakeaway,
  type LanguageCode,
  type TelemetryEntry,
} from "@/lib/types";

interface BookReaderViewProps {
  books: Chapter[];
  activeBookId: string;
  targetLanguage: LanguageCode;
  onChangeTargetLanguage: (lang: LanguageCode) => void;
  onSelectBook: (bookId: string) => void;
  onAddBook: (book: Chapter) => void;
  onUpdateBook: (book: Chapter) => void;
  onDeleteBook?: (bookId: string) => void;
  onOpenStudyStudio: (bookId: string) => void;
  onAddStarterCards: (book: Chapter, drafts: GeneratedFlashcardDraft[]) => void;
  onTelemetry: (entry: TelemetryEntry) => void;
}

const COVER_STYLES: Record<
  NonNullable<Chapter["coverTheme"]>,
  { bg: string; spine: string; badge: string }
> = {
  emerald: {
    bg: "from-[#065f46] via-[#0d9488] to-[#064e3b]",
    spine: "bg-[#043a2c]",
    badge: "bg-emerald-200/20 text-emerald-50",
  },
  indigo: {
    bg: "from-[#312e81] via-[#4f46e5] to-[#1e1b4b]",
    spine: "bg-[#17153b]",
    badge: "bg-indigo-200/20 text-indigo-50",
  },
  saffron: {
    bg: "from-[#c2410c] via-[#f97316] to-[#9a3412]",
    spine: "bg-[#7c2d12]",
    badge: "bg-amber-200/20 text-amber-50",
  },
  plum: {
    bg: "from-[#6b21a8] via-[#9333ea] to-[#4c1d95]",
    spine: "bg-[#3b0764]",
    badge: "bg-fuchsia-200/20 text-fuchsia-50",
  },
};

function paginateTextIntoBookPages(text: string, charsPerPage = 760): string[] {
  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length === 0) return [text.trim() || "Empty page."];

  const pages: string[] = [];
  let buffer = "";
  for (const para of paragraphs) {
    if (buffer && (buffer + "\n\n" + para).length > charsPerPage) {
      pages.push(buffer);
      buffer = para;
    } else {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    }
  }
  if (buffer) pages.push(buffer);
  return pages;
}

export function BookReaderView({
  books,
  activeBookId,
  targetLanguage,
  onChangeTargetLanguage,
  onSelectBook,
  onAddBook,
  onUpdateBook,
  onDeleteBook,
  onOpenStudyStudio,
  onAddStarterCards,
  onTelemetry,
}: BookReaderViewProps) {
  const [mode, setMode] = useState<"shelf" | "reading">("shelf");
  const [search, setSearch] = useState("");
  const [shelfFilter, setShelfFilter] = useState<"all" | "pdf" | "reading">("all");
  const [showImporter, setShowImporter] = useState(false);
  const [heroTab, setHeroTab] = useState<"reader" | "card" | "voice">("card");
  const [heroCardFlipped, setHeroCardFlipped] = useState(false);

  // Reading state
  const activeBook = books.find((b) => b.id === activeBookId) ?? books[0];
  const bookPages = useMemo(() => {
    if (!activeBook) return ["No book selected."];
    if (activeBook.pages && activeBook.pages.length > 0) return activeBook.pages;
    return paginateTextIntoBookPages(activeBook.originalText);
  }, [activeBook]);

  const totalSpreads = Math.max(1, Math.ceil(bookPages.length / 2));
  const [spreadIndex, setSpreadIndex] = useState(0);
  const [jumpInput, setJumpInput] = useState("1");
  const [bookSearch, setBookSearch] = useState("");
  const [showBookSearch, setShowBookSearch] = useState(false);
  const [readerDisplay, setReaderDisplay] = useState<"book" | "pdf">("book");
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [pdfBlobUrl, setPdfBlobUrl] = useState<string | null>(null);
  const [loadingPdfBlob, setLoadingPdfBlob] = useState(false);
  const [flipDirection, setFlipDirection] = useState<"next" | "prev" | null>(null);
  const [fontScale, setFontScale] = useState<"sm" | "md" | "lg">("md");
  const [paperTheme, setPaperTheme] = useState<"parchment" | "sepia" | "evening">("parchment");
  const [speakingPage, setSpeakingPage] = useState<"left" | "right" | null>(null);
  const [translatingSpread, setTranslatingSpread] = useState(false);
  const [analyzingSpread, setAnalyzingSpread] = useState(false);
  const [showAnalyzeRange, setShowAnalyzeRange] = useState(false);
  const [analyzeFrom, setAnalyzeFrom] = useState(1);
  const [analyzeTo, setAnalyzeTo] = useState(2);
  const [translatedPagesCache, setTranslatedPagesCache] = useState<Record<string, string>>({});

  // Importer state
  const [importTitle, setImportTitle] = useState("");
  const [importAuthor, setImportAuthor] = useState("");
  const [importSubject, setImportSubject] = useState("");
  const [importTheme, setImportTheme] = useState<NonNullable<Chapter["coverTheme"]>>("saffron");
  const [importText, setImportText] = useState("");
  const [importPages, setImportPages] = useState<string[] | null>(null);
  const [selectedPdfFile, setSelectedPdfFile] = useState<File | null>(null);
  const [loadFullPdf, setLoadFullPdf] = useState(true);
  const [startPage, setStartPage] = useState(1);
  const [endPage, setEndPage] = useState(3);
  const [ocrMode, setOcrMode] = useState<"auto" | "force-ocr">("auto");
  const [importing, setImporting] = useState(false);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const flipTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const safeSpread = Math.min(spreadIndex, totalSpreads - 1);
  const leftPageNum = safeSpread * 2;
  const rightPageNum = safeSpread * 2 + 1;

  useEffect(() => {
    setJumpInput(String(leftPageNum + 1));
    setAnalyzeFrom(leftPageNum + 1);
    setAnalyzeTo(Math.min(bookPages.length, rightPageNum < bookPages.length ? rightPageNum + 1 : leftPageNum + 1));
  }, [leftPageNum, rightPageNum, bookPages.length]);

  // Load original PDF Blob from IndexedDB (or fetch from pre-bundled pdfUrl & cache)
  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    if (!activeBook?.hasPdf) {
      setPdfBlob(null);
      setPdfBlobUrl(null);
      setLoadingPdfBlob(false);
      setReaderDisplay("book");
      return;
    }

    setLoadingPdfBlob(true);
    void loadPdfFileFromIdb(activeBook.id).then(async (cachedBlob) => {
      if (!active) return;
      let resolvedBlob = cachedBlob;
      if (!resolvedBlob && activeBook.pdfUrl) {
        try {
          const res = await fetch(activeBook.pdfUrl);
          if (res.ok) {
            resolvedBlob = await res.blob();
            void savePdfFileToIdb(activeBook.id, resolvedBlob);
          }
        } catch {
          resolvedBlob = null;
        }
      }
      if (!active) return;
      if (resolvedBlob) {
        createdUrl = URL.createObjectURL(resolvedBlob);
        setPdfBlob(resolvedBlob);
        setPdfBlobUrl(createdUrl);
      } else {
        setPdfBlob(null);
        setPdfBlobUrl(null);
      }
      setLoadingPdfBlob(false);
    });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [activeBook?.id, activeBook?.hasPdf, activeBook?.pdfUrl]);

  const leftRawText = bookPages[leftPageNum] ?? "";
  const rightRawText = bookPages[rightPageNum] ?? "";

  const leftCacheKey = `${activeBook?.id}:${targetLanguage}:${leftPageNum}`;
  const rightCacheKey = `${activeBook?.id}:${targetLanguage}:${rightPageNum}`;
  const leftText = translatedPagesCache[leftCacheKey] ?? leftRawText;
  const rightText = translatedPagesCache[rightCacheKey] ?? rightRawText;

  const searchMatches = useMemo(() => {
    const q = bookSearch.trim().toLowerCase();
    if (!q || q.length < 2) return [];
    const hits: { pageNum: number; snippet: string }[] = [];
    for (let i = 0; i < bookPages.length; i++) {
      const idx = bookPages[i].toLowerCase().indexOf(q);
      if (idx !== -1) {
        const start = Math.max(0, idx - 30);
        const end = Math.min(bookPages[i].length, idx + 70);
        hits.push({ pageNum: i + 1, snippet: bookPages[i].slice(start, end) });
        if (hits.length >= 12) break;
      }
    }
    return hits;
  }, [bookSearch, bookPages]);

  const goToPage = useCallback(
    (targetPageOneIndexed: number) => {
      const clamped = Math.max(1, Math.min(bookPages.length, targetPageOneIndexed));
      const targetSpread = Math.floor((clamped - 1) / 2);
      stopAllAudio();
      setSpeakingPage(null);
      setSpreadIndex(targetSpread);
      if (activeBook) {
        onUpdateBook({ ...activeBook, lastReadSpread: targetSpread });
      }
    },
    [bookPages.length, activeBook, onUpdateBook]
  );

  const triggerPageTurn = useCallback(
    (dir: "next" | "prev") => {
      if (flipDirection) return;
      if (dir === "next" && safeSpread >= totalSpreads - 1) return;
      if (dir === "prev" && safeSpread <= 0) return;

      stopAllAudio();
      setSpeakingPage(null);
      setFlipDirection(dir);

      if (flipTimeoutRef.current) clearTimeout(flipTimeoutRef.current);
      flipTimeoutRef.current = setTimeout(() => {
        const nextSpread = dir === "next" ? safeSpread + 1 : safeSpread - 1;
        setSpreadIndex(nextSpread);
        setFlipDirection(null);
        if (activeBook) {
          onUpdateBook({ ...activeBook, lastReadSpread: nextSpread });
        }
      }, 540);
    },
    [flipDirection, safeSpread, totalSpreads, activeBook, onUpdateBook]
  );

  useEffect(() => {
    if (mode !== "reading") return;
    const onKey = (e: KeyboardEvent) => {
      if (document.activeElement?.tagName === "INPUT") return;
      if (e.key === "ArrowRight") triggerPageTurn("next");
      if (e.key === "ArrowLeft") triggerPageTurn("prev");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mode, triggerPageTurn]);

  useEffect(() => {
    return () => {
      if (flipTimeoutRef.current) clearTimeout(flipTimeoutRef.current);
    };
  }, []);

  const openBook = (book: Chapter) => {
    onSelectBook(book.id);
    setSpreadIndex(book.lastReadSpread ?? 0);
    setReaderDisplay(book.hasPdf ? "pdf" : "book");
    setShowBookSearch(false);
    setBookSearch("");
    setMode("reading");
  };

  const handleTranslateSpread = async () => {
    if (!activeBook || targetLanguage === activeBook.sourceLanguage) return;
    setTranslatingSpread(true);
    try {
      const translateOne = async (txt: string) => {
        if (!txt.trim()) return "";
        const res = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: txt,
          sourceLanguageCode: activeBook.sourceLanguage,
          targetLanguageCode: targetLanguage,
          style: "code-mixed",
        }),
        });
        const data = (await res.json()) as {
          translatedText?: string;
          telemetry?: TelemetryEntry;
          error?: string;
        };
        if (!res.ok) throw new Error(data.error || "Translation failed");
        if (data.telemetry) onTelemetry(data.telemetry);
        return data.translatedText ?? txt;
      };

      const [tLeft, tRight] = await Promise.all([
        translateOne(leftRawText),
        rightRawText ? translateOne(rightRawText) : Promise.resolve(""),
      ]);

      setTranslatedPagesCache((prev) => ({
        ...prev,
        [leftCacheKey]: tLeft,
        ...(rightRawText ? { [rightCacheKey]: tRight } : {}),
      }));
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not translate spread");
    } finally {
      setTranslatingSpread(false);
    }
  };

  const handleSpeakPage = async (side: "left" | "right") => {
    if (speakingPage === side) {
      stopAllAudio();
      setSpeakingPage(null);
      return;
    }
    const text = side === "left" ? leftText : rightText;
    if (!text.trim()) return;
    const isTranslated =
      side === "left"
        ? Boolean(translatedPagesCache[leftCacheKey])
        : Boolean(translatedPagesCache[rightCacheKey]);

    setSpeakingPage(side);
    try {
      await speakTextWithBulbul({
        text: text.slice(0, 1000),
        targetLanguageCode: isTranslated ? targetLanguage : activeBook.sourceLanguage,
        onTelemetry,
      });
    } finally {
      setSpeakingPage(null);
    }
  };

  /**
   * Sends the user's selected page range (default: current 2-page spread, max 10 pages)
   * to Sarvam 105B to generate TL;DR, Concepts, Flashcards & Quiz, then opens Studio.
   */
  const handleStudySelectedPages = async (fromPage = analyzeFrom, toPage = analyzeTo) => {
    if (!activeBook) return;
    stopAllAudio();

    const safeFrom = Math.max(1, Math.min(bookPages.length, fromPage));
    const safeTo = Math.max(safeFrom, Math.min(bookPages.length, toPage));
    if (safeTo - safeFrom + 1 > 10) {
      alert("Please select at most 10 pages per AI analysis batch to keep token usage minimal (~₹0.015).");
      return;
    }

    const rawSlice = bookPages.slice(safeFrom - 1, safeTo);
    const cleanedPages = rawSlice
      .map((pageTxt, offset) => {
        const cleaned = pageTxt.replace(/\[Page \d+ contains no selectable text\]/gi, "").trim();
        return cleaned ? `[Page ${safeFrom + offset}]\n${cleaned}` : "";
      })
      .filter(Boolean);

    const selectedText = cleanedPages.join("\n\n").trim();

    if (selectedText.length < 30) {
      alert(
        `Pages ${safeFrom}–${safeTo} appear to be scanned images without selectable text. To analyze scanned pages, re-import that 1–3 page range with "OCR (max 3p)" enabled in the Importer.`
      );
      return;
    }

    if (
      activeBook.id.startsWith("sample-") &&
      activeBook.starterFlashcards?.length &&
      safeFrom === 1 &&
      safeTo <= 2
    ) {
      onOpenStudyStudio(activeBook.id);
      return;
    }

    setAnalyzingSpread(true);
    try {
      const pageLabel = safeFrom === safeTo ? `Page ${safeFrom}` : `Pages ${safeFrom}–${safeTo}`;
      const res = await fetch("/api/concepts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: `${activeBook.title} (${pageLabel})`,
          text: selectedText,
        }),
      });
      const pack = (await res.json()) as {
        genre?: string;
        tldr?: string;
        concepts?: Chapter["concepts"];
        commonMisconception?: string;
        starterFlashcards?: GeneratedFlashcardDraft[];
        keyTakeaways?: KeyTakeaway[];
        telemetry?: TelemetryEntry;
        error?: string;
      };
      if (!res.ok) throw new Error(pack.error || "Failed to analyze pages");
      if (pack.telemetry) onTelemetry(pack.telemetry);

      const updatedBook: Chapter = {
        ...activeBook,
        originalText: selectedText,
        genre: pack.genre || activeBook.genre,
        tldr: pack.tldr || activeBook.tldr,
        concepts: pack.concepts?.length ? pack.concepts : activeBook.concepts,
        commonMisconception: pack.commonMisconception || activeBook.commonMisconception,
        starterFlashcards: pack.starterFlashcards?.length
          ? pack.starterFlashcards
          : activeBook.starterFlashcards,
        keyTakeaways: pack.keyTakeaways?.length
          ? pack.keyTakeaways
          : activeBook.keyTakeaways,
      };
      onUpdateBook(updatedBook);
      if (updatedBook.starterFlashcards?.length) {
        onAddStarterCards(updatedBook, updatedBook.starterFlashcards);
      }
      setShowAnalyzeRange(false);
      onOpenStudyStudio(updatedBook.id);
    } catch (err) {
      alert(err instanceof Error ? err.message : "Could not analyze selected pages");
    } finally {
      setAnalyzingSpread(false);
    }
  };

  const handleImportFile = async (file: File) => {
    setImportError(null);
    setImporting(true);
    const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";
    setSelectedPdfFile(isPdf ? file : null);
    setImportStatus(
      loadFullPdf && ocrMode === "auto"
        ? `Loading ALL pages of ${file.name} locally (₹0)...`
        : `Reading ${file.name} (pages ${startPage}–${endPage})...`
    );
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("language", "en-IN");
      form.append("fullBook", String(loadFullPdf && ocrMode === "auto"));
      form.append("startPage", String(startPage));
      form.append("endPage", String(endPage));
      form.append("ocrMode", ocrMode);

      const res = await fetch("/api/parse", { method: "POST", body: form });
      const data = (await res.json()) as {
        jobId?: string;
        status?: string;
        markdown?: string;
        pages?: string[];
        totalPagesInFile?: number;
        pagesParsedRange?: string;
        telemetry?: TelemetryEntry;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Import failed");
      if (data.telemetry) onTelemetry(data.telemetry);

      let finalMarkdown = data.markdown ?? "";
      const extractedPages = data.pages ?? null;

      if (data.jobId && data.status !== "completed") {
        let done = false;
        for (let i = 0; i < 60; i++) {
          await new Promise((r) => setTimeout(r, 2500));
          const poll = await (await fetch(`/api/parse?jobId=${encodeURIComponent(data.jobId)}`)).json();
          if (poll.error) throw new Error(poll.error);
          if (poll.status === "completed" || poll.status === "partially_completed") {
            if (poll.telemetry) onTelemetry(poll.telemetry);
            finalMarkdown = poll.markdown ?? "";
            done = true;
            break;
          }
          setImportStatus(`Document AI: ${poll.status}...`);
        }
        if (!done) throw new Error("Document AI timed out");
      }

      const pagesList =
        extractedPages && extractedPages.length > 0
          ? extractedPages
          : paginateTextIntoBookPages(finalMarkdown);

      setImportText(finalMarkdown);
      setImportPages(pagesList);
      if (!importTitle) setImportTitle(file.name.replace(/\.[^.]+$/, ""));
      setImportStatus(
        `Ready! Loaded all ${pagesList.length} pages${
          data.totalPagesInFile ? ` of ${data.totalPagesInFile}` : ""
        } (${data.telemetry?.estimatedCostInr === 0 ? "₹0 local" : "OCR"}). Click "Add Book & Read Now".`
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Failed to import book");
      setImportStatus(null);
    } finally {
      setImporting(false);
    }
  };

  /**
   * Saves both the extracted pages AND the original PDF Blob to IndexedDB (₹0 AI spend!).
   */
  const handleCreateBookZeroCost = async () => {
    if (!selectedPdfFile && (!importText.trim() || importText.trim().length < 20)) {
      setImportError("Upload a PDF/notes or paste at least 20 characters first.");
      return;
    }
    const bookId = `book-${Date.now()}`;
    const hasOriginalPdf = Boolean(selectedPdfFile);
    const fallbackNotice =
      "Original PDF saved! Switch to '3D PDF Book' in the toolbar to flip through all pages directly.";
    const cleanText = importText.trim() || fallbackNotice;
    const finalPages =
      importPages && importPages.length > 0
        ? importPages
        : paginateTextIntoBookPages(cleanText);

    if (selectedPdfFile) {
      await savePdfFileToIdb(bookId, selectedPdfFile);
    }

    const newBook: Chapter = {
      id: bookId,
      title: importTitle.trim() || selectedPdfFile?.name.replace(/\.[^.]+$/, "") || "Imported Book",
      author: importAuthor.trim() || `${finalPages.length} Pages · Personal Library`,
      subject: importSubject.trim() || (hasOriginalPdf ? "3D PDF + Text" : "Full Book"),
      coverTheme: importTheme,
      tldr: `Select a page range and click "Analyze Pages & Build Cards" to generate a clear Chapter Summary, concepts, flashcards, and key takeaways.`,
      sourceType: "paste",
      sourceLanguage: "en-IN",
      originalText: finalPages.slice(0, 2).join("\n\n"),
      pages: finalPages,
      hasPdf: hasOriginalPdf,
      pdfFileName: selectedPdfFile?.name,
      lastReadSpread: 0,
      concepts: [],
      commonMisconception: "Read a spread and click 'Study This Spread (AI)' to analyze traps.",
      createdAt: Date.now(),
    };

    onAddBook(newBook);
    setShowImporter(false);
    setImportTitle("");
    setImportAuthor("");
    setImportSubject("");
    setImportText("");
    setImportPages(null);
    setSelectedPdfFile(null);
    setImportStatus(null);
    setSpreadIndex(0);
    setReaderDisplay(hasOriginalPdf ? "pdf" : "book");
    setMode("reading");
  };

  const filteredBooks = books.filter((b) => {
    if (shelfFilter === "pdf" && !b.hasPdf) return false;
    if (shelfFilter === "reading" && (b.lastReadSpread ?? 0) === 0) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      b.title.toLowerCase().includes(q) ||
      b.subject.toLowerCase().includes(q) ||
      (b.author ?? "").toLowerCase().includes(q)
    );
  });

  const textSizeClass =
    fontScale === "sm"
      ? "text-[14px] leading-7"
      : fontScale === "lg"
        ? "text-[17px] leading-8"
        : "text-[15.5px] leading-[1.85]";

  if (mode === "shelf") {
    const totalPagesAcrossShelf = books.reduce(
      (sum, b) =>
        sum + (b.pages?.length ?? b.pageCountHint ?? paginateTextIntoBookPages(b.originalText).length),
      0
    );
    const bookmarkedCount = books.filter((b) => (b.lastReadSpread ?? 0) > 0).length;

    return (
      <section className="animate-book-bloom space-y-6">
        {/* Dynamic Interactive Midnight-Indigo Hero Stage */}
        <div className="relative overflow-hidden rounded-[32px] bg-gradient-to-br from-[#0d0e1f] via-[#171738] to-[#231942] p-6 text-white shadow-[0_24px_60px_-15px_rgba(17,18,38,0.45)] ring-1 ring-white/10 sm:p-8 lg:p-10">
          {/* Animated Aurora Orbs & Subtle Tech-Dot Grid */}
          <div className="hero-dot-grid pointer-events-none absolute inset-0 opacity-35" aria-hidden="true" />
          <div
            className="animate-aurora pointer-events-none absolute -top-24 -left-16 h-80 w-80 rounded-full bg-[#5b4bff]/35 blur-3xl"
            aria-hidden="true"
          />
          <div
            className="animate-aurora pointer-events-none absolute -right-16 -bottom-24 h-80 w-80 rounded-full bg-[#ff5a2f]/30 blur-3xl [animation-delay:2.5s]"
            aria-hidden="true"
          />

          <div className="relative grid items-center gap-8 lg:grid-cols-12">
            {/* Left Copy & High-Impact CTAs */}
            <div className="space-y-5 lg:col-span-7">
              <div className="inline-flex flex-wrap items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3.5 py-1 text-[11px] font-semibold text-[#e6e4ff] backdrop-blur-md">
                <Sparkles className="h-3.5 w-3.5 text-[#ff8a5b]" />
                <span>Interactive 3D Book Reader · Indian Languages · Sarvam AI</span>
              </div>

              <h2 className="font-serif text-3xl font-bold leading-[1.12] tracking-tight text-white sm:text-4xl lg:text-[44px]">
                Read Any Book Deeply.{" "}
                <span className="animate-gradient-text bg-gradient-to-r from-[#ff7a45] via-[#ffc46b] to-[#a78bfa] bg-clip-text text-transparent">
                  Remember Every Idea.
                </span>
              </h2>

              <p className="max-w-xl text-sm leading-relaxed text-[#c6c7e2]">
                Upload full PDF books in seconds at <strong className="text-emerald-300">₹0 local cost</strong>, read in a sleek 3D page-turn spread, flip genre-tailored explanation cards, and speak what you understood for instant recall scoring.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowImporter(true);
                    setTimeout(() => fileRef.current?.click(), 80);
                  }}
                  className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-[#ff5a2f] to-[#ff8547] px-5 py-3 text-xs font-extrabold text-white shadow-[0_12px_28px_-8px_rgba(255,90,47,0.65)] transition duration-200 hover:-translate-y-0.5 hover:brightness-105"
                >
                  <FileUp className="h-4 w-4" />
                  Upload Full PDF / Book
                </button>

                <button
                  type="button"
                  onClick={() => setShowImporter((v) => !v)}
                  className="inline-flex items-center gap-2 rounded-2xl border border-white/20 bg-white/10 px-4.5 py-3 text-xs font-bold text-white backdrop-blur-md transition hover:bg-white/15"
                >
                  {showImporter ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4 text-[#a78bfa]" />}
                  {showImporter ? "Hide Importer" : "Paste Notes or Configure"}
                </button>

                {books.length > 0 && (
                  <button
                    type="button"
                    onClick={() => openBook(books[0])}
                    className="inline-flex items-center gap-2 rounded-2xl border border-emerald-400/30 bg-emerald-500/15 px-4 py-3 text-xs font-bold text-emerald-200 transition hover:bg-emerald-500/25"
                  >
                    <BookOpen className="h-4 w-4" />
                    Continue Reading →
                  </button>
                )}
              </div>

              {/* Live Feature & Shelf Stats Strip */}
              <div className="flex flex-wrap items-center gap-2.5 pt-2 text-[11px] font-semibold text-[#d2d3ec]">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1 ring-1 ring-white/12">
                  <Library className="h-3.5 w-3.5 text-[#a78bfa]" />
                  {books.length} {books.length === 1 ? "Book Uploaded" : "Books Uploaded"}
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1 font-mono ring-1 ring-white/12">
                  {totalPagesAcrossShelf} Pages Ready
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/8 px-3 py-1 ring-1 ring-white/12">
                  <Bookmark className="h-3.5 w-3.5 text-[#ff7a45]" />
                  {bookmarkedCount} Bookmarked
                </span>
              </div>
            </div>

            {/* Right Interactive Live Product Showcase */}
            <div className="lg:col-span-5">
              <div className="animate-float-slow relative rounded-3xl border border-white/15 bg-white/10 p-4 shadow-2xl backdrop-blur-xl">
                {/* Interactive Mode Switcher inside Showcase */}
                <div className="mb-3 flex items-center justify-between gap-2">
                  <div className="flex rounded-xl bg-black/35 p-1 text-[11px] font-bold">
                    {(
                      [
                        { id: "card", label: "3D Card" },
                        { id: "reader", label: "3D Spread" },
                        { id: "voice", label: "Voice 94%" },
                      ] as const
                    ).map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          setHeroTab(t.id);
                          setHeroCardFlipped(false);
                        }}
                        className={`rounded-lg px-2.5 py-1 transition ${
                          heroTab === t.id
                            ? "bg-gradient-to-r from-[#ff5a2f] to-[#ff7d47] text-white shadow-xs"
                            : "text-white/70 hover:text-white"
                        }`}
                      >
                        {t.label}
                      </button>
                    ))}
                  </div>
                  <span className="rounded-full bg-emerald-400/20 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300 ring-1 ring-emerald-400/30">
                    Interactive Preview
                  </span>
                </div>

                {heroTab === "card" && (
                  <div
                    onClick={() => setHeroCardFlipped((f) => !f)}
                    className="perspective-1000 h-56 cursor-pointer"
                  >
                    <div
                      className={`preserve-3d relative h-full w-full transition-transform duration-500 ${
                        heroCardFlipped ? "rotate-y-180" : ""
                      }`}
                    >
                      <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-2xl border border-white/20 bg-gradient-to-br from-[#191a38] to-[#27204d] p-5">
                        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider">
                          <span className="rounded-full bg-[#5b4bff]/35 px-2.5 py-0.5 text-[#d4ceff] ring-1 ring-[#a78bfa]/35">
                            Genre-Smart Card
                          </span>
                          <span className="text-[#ff9c70]">Tap to flip ↻</span>
                        </div>
                        <p className="font-serif text-lg font-bold leading-snug text-white">
                          Why does explaining a chapter aloud expose hidden gaps faster than re-reading?
                        </p>
                        <div className="flex items-center justify-between text-[11px] text-white/65">
                          <span>Active Recall + Feynman Method</span>
                          <span className="font-mono text-[#ff9c70]">Sarvam 105B</span>
                        </div>
                      </div>

                      <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-2xl border border-[#ff7a45]/40 bg-gradient-to-br from-[#231942] to-[#151733] p-5">
                        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#ff9c70]">
                          <span>Concept Explanation</span>
                          <span className="text-white/60">Tap to flip back</span>
                        </div>
                        <p className="text-xs leading-relaxed text-[#e6e7ff]">
                          Passive re-reading mistakes familiarity for mastery. Speaking aloud forces your brain to reconstruct causal links without looking at jargon—immediately revealing any fuzzy step.
                        </p>
                        <div className="rounded-xl bg-white/10 px-3 py-1.5 text-[11px] font-semibold text-amber-200">
                          Hook: Teach it simply so a 12-year-old gets it!
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {heroTab === "reader" && (
                  <div className="grid h-56 grid-cols-2 gap-2 rounded-2xl border border-white/15 bg-[#121329] p-3">
                    <div className="flex flex-col justify-between rounded-xl bg-[#fffdf9] p-3.5 text-[#111226] shadow-inner">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#5b4bff]">
                        Page 1 · Original
                      </span>
                      <p className="font-serif text-xs leading-relaxed">
                        <span className="float-left mr-1.5 font-serif text-2xl font-bold leading-none text-[#ff5a2f]">
                          A
                        </span>
                        great book turns pages effortlessly—switching smoothly between PDF view, text spread, and Indian languages.
                      </p>
                      <span className="font-mono text-[9px] text-[#6d6e87]">3D Hardcover Spread</span>
                    </div>
                    <div className="flex flex-col justify-between rounded-xl bg-[#f6f5ff] p-3.5 text-[#111226] shadow-inner">
                      <span className="text-[9px] font-bold uppercase tracking-wider text-[#ff5a2f]">
                        Page 2 · हिन्दी / हिंदी
                      </span>
                      <p className="text-[11px] leading-relaxed text-[#262845]">
                        किसी भी पेज रेंज को चुनें और Mayura के साथ अपनी भाषा में तुरंत समझें।
                      </p>
                      <span className="rounded-lg bg-[#5b4bff] px-2 py-1 text-center text-[10px] font-bold text-white">
                        Analyze Pages →
                      </span>
                    </div>
                  </div>
                )}

                {heroTab === "voice" && (
                  <div className="flex h-56 flex-col justify-between rounded-2xl border border-white/15 bg-gradient-to-br from-[#151734] to-[#231942] p-5">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-400/20 px-2.5 py-0.5 text-[10px] font-bold text-emerald-300">
                        ● Saaras v4 · Hinglish Ready
                      </span>
                      <span className="font-mono text-xs font-bold text-[#ff9c70]">Prism · 44ms</span>
                    </div>

                    <div className="rounded-xl bg-white/8 p-3 text-xs italic text-[#dcdcf5]">
                      &ldquo;Basically is chapter mein author batata hai ki small daily habits compound exponentially...&rdquo;
                    </div>

                    <div className="flex items-center justify-between gap-3">
                      <div className="flex h-7 items-end gap-1">
                        <span className="eq-bar h-6 w-1.5 rounded-full bg-[#ff7a45]" />
                        <span className="eq-bar h-4 w-1.5 rounded-full bg-[#a78bfa] [animation-delay:120ms]" />
                        <span className="eq-bar h-7 w-1.5 rounded-full bg-[#ff7a45] [animation-delay:240ms]" />
                        <span className="eq-bar h-5 w-1.5 rounded-full bg-emerald-400 [animation-delay:360ms]" />
                        <span className="eq-bar h-6 w-1.5 rounded-full bg-[#a78bfa] [animation-delay:480ms]" />
                      </div>
                      <span className="rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-extrabold text-white shadow-xs">
                        94% Mastered
                      </span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Book Importer / Press Drawer */}
        {showImporter && (
          <div className="animate-fade-up rounded-[28px] border border-[#dad6ee] bg-white p-6 shadow-[0_18px_45px_-20px_rgba(91,75,255,0.2)] dark:border-[#2a2c50] dark:bg-[#12142a]">
            <div className="grid gap-5 lg:grid-cols-12">
              <div
                onClick={() => fileRef.current?.click()}
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#c7c2e4] bg-gradient-to-br from-[#f8f7ff] to-[#fff6f2] p-6 text-center transition hover:border-[#5b4bff] hover:shadow-sm dark:border-[#3c3f73] dark:from-[#181a38] dark:to-[#22172c] lg:col-span-5"
              >
                <input
                  ref={fileRef}
                  type="file"
                  accept=".pdf,.txt,.md,.png,.jpg,.jpeg"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = "";
                    if (f) void handleImportFile(f);
                  }}
                />
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5b4bff] to-[#8b5cf6] text-white shadow-md">
                  <FileUp className="h-6 w-6" />
                </div>
                <p className="text-sm font-bold text-[#111226] dark:text-white">Drop or Browse Your Full PDF Book</p>
                <p className="mt-1 text-xs text-[#5d5f78] dark:text-[#9fa2c4]">
                  Extracts <strong>every page</strong> locally at <strong className="text-emerald-600 dark:text-emerald-400">₹0.00</strong> and stores it offline in your browser.
                </p>

                <div
                  onClick={(e) => e.stopPropagation()}
                  className="mt-4 w-full space-y-2 rounded-xl bg-white p-3 text-left text-xs ring-1 ring-[#e3e0f0] dark:bg-[#0e1022] dark:ring-[#2a2d52]"
                >
                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#111226] dark:text-[#f1f2fc]">
                    <input
                      type="checkbox"
                      checked={loadFullPdf && ocrMode === "auto"}
                      onChange={(e) => {
                        setLoadFullPdf(e.target.checked);
                        if (e.target.checked) setOcrMode("auto");
                      }}
                      className="accent-[#5b4bff]"
                    />
                    Load Full PDF (All Pages · ₹0 Local)
                  </label>

                  {(!loadFullPdf || ocrMode === "force-ocr") && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="font-semibold text-[#4b4d66] dark:text-[#a6a9cb]">Pages:</span>
                      <input
                        type="number"
                        min={1}
                        value={startPage}
                        onChange={(e) => setStartPage(Math.max(1, Number(e.target.value) || 1))}
                        className="w-12 rounded border border-[#d6d2ea] px-1.5 py-0.5 text-center font-mono dark:border-[#343763] dark:bg-[#141630] dark:text-white"
                      />
                      <span>–</span>
                      <input
                        type="number"
                        min={startPage}
                        value={endPage}
                        onChange={(e) =>
                          setEndPage(Math.max(startPage, Number(e.target.value) || startPage))
                        }
                        className="w-12 rounded border border-[#d6d2ea] px-1.5 py-0.5 text-center font-mono dark:border-[#343763] dark:bg-[#141630] dark:text-white"
                      />
                      <select
                        value={ocrMode}
                        onChange={(e) => setOcrMode(e.target.value as "auto" | "force-ocr")}
                        className="rounded border border-[#d6d2ea] bg-[#f8f7fc] px-2 py-0.5 text-[11px] dark:border-[#343763] dark:bg-[#141630] dark:text-white"
                      >
                        <option value="auto">Local ₹0</option>
                        <option value="force-ocr">OCR (max 3p)</option>
                      </select>
                    </div>
                  )}
                </div>
              </div>

              <div className="space-y-3 lg:col-span-7">
                <div className="grid gap-2.5 sm:grid-cols-3">
                  <input
                    type="text"
                    placeholder="Book title"
                    value={importTitle}
                    onChange={(e) => setImportTitle(e.target.value)}
                    className="rounded-xl border border-[#dcd9ec] px-3 py-2 text-xs outline-none focus:border-[#5b4bff] dark:border-[#2e3159] dark:bg-[#0e1022] dark:text-white"
                  />
                  <input
                    type="text"
                    placeholder="Author / Source"
                    value={importAuthor}
                    onChange={(e) => setImportAuthor(e.target.value)}
                    className="rounded-xl border border-[#dcd9ec] px-3 py-2 text-xs outline-none focus:border-[#5b4bff] dark:border-[#2e3159] dark:bg-[#0e1022] dark:text-white"
                  />
                  <input
                    type="text"
                    placeholder="Subject tag"
                    value={importSubject}
                    onChange={(e) => setImportSubject(e.target.value)}
                    className="rounded-xl border border-[#dcd9ec] px-3 py-2 text-xs outline-none focus:border-[#5b4bff] dark:border-[#2e3159] dark:bg-[#0e1022] dark:text-white"
                  />
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-[#4b4d66] dark:text-[#a6a9cb]">Cover Theme:</span>
                  {(["saffron", "indigo", "emerald", "plum"] as const).map((theme) => (
                    <button
                      key={theme}
                      type="button"
                      onClick={() => setImportTheme(theme)}
                      className={`h-6 w-6 rounded-full bg-gradient-to-br ${COVER_STYLES[theme].bg} ${
                        importTheme === theme ? "ring-2 ring-[#111226] ring-offset-2 dark:ring-white dark:ring-offset-[#12142a]" : ""
                      }`}
                      aria-label={theme}
                    />
                  ))}
                </div>

                <textarea
                  rows={4}
                  placeholder="Book preview appears here once loaded (or paste book text directly)..."
                  value={importText.slice(0, 4000)}
                  onChange={(e) => {
                    setImportText(e.target.value);
                    setImportPages(null);
                  }}
                  className="w-full rounded-xl border border-[#dcd9ec] bg-[#faf9fe] p-3 text-xs leading-relaxed outline-none focus:border-[#5b4bff] dark:border-[#2e3159] dark:bg-[#0e1022] dark:text-[#e6e7f7]"
                />

                {importStatus && (
                  <p className="flex items-center gap-1.5 text-xs font-semibold text-[#5b4bff] dark:text-[#a78bfa]">
                    {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {importStatus}
                  </p>
                )}
                {importError && <p className="text-xs font-semibold text-red-600 dark:text-red-400">{importError}</p>}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#6d6e87] dark:text-[#989bb9]">
                    Zero AI tokens consumed on import — analyze only the pages you pick!
                  </span>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => void handleCreateBookZeroCost()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#ff5a2f] to-[#ff7d47] px-4.5 py-2.5 text-xs font-bold text-white shadow-sm hover:brightness-105 disabled:opacity-50"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Add Book &amp; Read Now (₹0)
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modern Interactive Library Bar + Shelf */}
        <div className="rounded-[30px] border border-[#e3e0f0] bg-white/85 p-5 shadow-[0_14px_40px_-20px_rgba(17,18,38,0.12)] backdrop-blur-md dark:border-[#26284a] dark:bg-[#121428]/90 sm:p-7">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-serif text-xl font-bold text-[#111226] dark:text-white">Your Library</h3>
              <div className="flex rounded-full border border-[#e3e0f0] bg-[#f6f5fb] p-1 text-xs dark:border-[#2b2d54] dark:bg-[#0c0d1c]">
                {(
                  [
                    { id: "all", label: "All Volumes" },
                    { id: "pdf", label: "PDF Books" },
                    { id: "reading", label: "In Progress" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setShelfFilter(f.id)}
                    className={`rounded-full px-3 py-1 text-[11px] font-bold transition ${
                      shelfFilter === f.id
                        ? "bg-[#111226] text-white shadow-xs dark:bg-[#5b4bff]"
                        : "text-[#5d5f78] hover:text-[#111226] dark:text-[#9fa2c4] dark:hover:text-white"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3.5 h-3.5 w-3.5 text-[#7c7e98]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search books, authors, tags..."
                className="w-64 rounded-full border border-[#dedbef] bg-[#f9f8fd] py-2 pr-4 pl-9 text-xs text-[#111226] outline-none transition focus:border-[#5b4bff] focus:bg-white focus:ring-2 focus:ring-[#e8e5ff] dark:border-[#2e3159] dark:bg-[#0d0e1f] dark:text-white dark:focus:bg-[#141630]"
              />
            </div>
          </div>

          {filteredBooks.length === 0 ? (
            <div className="grid gap-4 md:grid-cols-3">
              {/* Interactive Step 1 Dropzone */}
              <button
                type="button"
                onClick={() => {
                  setShowImporter(true);
                  setTimeout(() => fileRef.current?.click(), 80);
                }}
                className="group flex flex-col items-start justify-between rounded-3xl border-2 border-dashed border-[#c4bef0] bg-gradient-to-br from-[#f7f6ff] via-white to-[#fff5f1] p-6 text-left transition-all duration-300 hover:-translate-y-1 hover:border-[#5b4bff] hover:shadow-lg dark:border-[#3c3f73] dark:from-[#171936] dark:via-[#121428] dark:to-[#221728]"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ff5a2f] to-[#ff8547] text-white shadow-md transition group-hover:scale-105">
                  <FileUp className="h-6 w-6" />
                </div>
                <div className="mt-4">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5b4bff] dark:text-[#a78bfa]">
                    Step 01 · Start Here
                  </span>
                  <h4 className="mt-1 font-serif text-lg font-bold text-[#111226] dark:text-white">
                    {books.length === 0 ? "Drop Your First PDF Book" : "No Matching Books"}
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#5d5f78] dark:text-[#a4a7c8]">
                    {books.length === 0
                      ? "Click to pick any PDF or notes file. All pages open immediately at ₹0 cost."
                      : "Clear your filter or search query, or import another volume."}
                  </p>
                </div>
                <span className="mt-4 inline-flex items-center gap-1 text-xs font-extrabold text-[#ff5a2f]">
                  Browse Files →
                </span>
              </button>

              <div className="flex flex-col justify-between rounded-3xl border border-[#e5e2f2] bg-[#faf9fe] p-6 dark:border-[#2a2c4f] dark:bg-[#161832]">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#ece9ff] text-[#5b4bff] dark:bg-[#27245e] dark:text-[#b7aeff]">
                  <BookOpen className="h-6 w-6" />
                </div>
                <div className="mt-4">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#5b4bff] dark:text-[#a78bfa]">
                    Step 02 · Immersive Reading
                  </span>
                  <h4 className="mt-1 font-serif text-lg font-bold text-[#111226] dark:text-white">
                    3D Spread &amp; Bhasha Bridge
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#5d5f78] dark:text-[#a4a7c8]">
                    Flip realistic 3D pages in Day, Tea, or Night mode and translate any spread into Hindi, Telugu, Tamil, and more.
                  </p>
                </div>
                <span className="mt-4 text-[11px] font-semibold text-[#7b7d98] dark:text-[#8d90b5]">
                  Supports Original PDF + Extracted Text
                </span>
              </div>

              <div className="flex flex-col justify-between rounded-3xl border border-[#e5e2f2] bg-[#faf9fe] p-6 dark:border-[#2a2c4f] dark:bg-[#161832]">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
                  <Sparkles className="h-6 w-6" />
                </div>
                <div className="mt-4">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400">
                    Step 03 · Active Recall
                  </span>
                  <h4 className="mt-1 font-serif text-lg font-bold text-[#111226] dark:text-white">
                    Smart Cards &amp; Voice Grading
                  </h4>
                  <p className="mt-1 text-xs leading-relaxed text-[#5d5f78] dark:text-[#a4a7c8]">
                    Select any page range to build genre-aware concept cards, clear takeaways, and instant spoken recall feedback.
                  </p>
                </div>
                <span className="mt-4 text-[11px] font-semibold text-[#7b7d98] dark:text-[#8d90b5]">
                  Sarvam 105B · Saaras v4 · Prism
                </span>
              </div>
            </div>
          ) : (
            <div className="grid gap-7 sm:grid-cols-2 lg:grid-cols-4">
              {filteredBooks.map((book, idx) => {
                const theme = COVER_STYLES[book.coverTheme ?? "saffron"];
                const pagesCount =
                  book.pages?.length ??
                  book.pageCountHint ??
                  paginateTextIntoBookPages(book.originalText).length;
                const bookmarkPage = (book.lastReadSpread ?? 0) * 2 + 1;
                const isBookmarked = bookmarkPage > 1;
                const readPct = Math.min(100, Math.round((bookmarkPage / Math.max(1, pagesCount)) * 100));

                return (
                  <div
                    key={book.id}
                    style={{ animationDelay: `${Math.min(idx, 6) * 65}ms` }}
                    onClick={() => openBook(book)}
                    className="animate-card-deal group relative flex h-[340px] cursor-pointer transition-transform duration-300 hover:-translate-y-2.5 hover:-rotate-1"
                  >
                    {/* Hardcover Volume */}
                    <div className="book-volume-3d cover-sheen relative flex flex-1 flex-col justify-between overflow-hidden rounded-r-2xl rounded-l-[6px] p-5 text-white transition-all duration-300">
                      <div className={`absolute inset-0 bg-gradient-to-br ${theme.bg}`} />
                      <div className={`absolute inset-y-0 left-0 w-4 ${theme.spine} opacity-95`} />
                      <div className="absolute inset-y-0 left-4 w-[2px] bg-black/25" />
                      <div className="pointer-events-none absolute inset-y-3 right-3 left-6 rounded-r-xl border border-white/20" />

                      {isBookmarked && (
                        <div className="animate-ribbon-sway pointer-events-none absolute -top-0.5 right-6 z-20 flex flex-col items-center">
                          <div className="h-9 w-3.5 bg-gradient-to-b from-[#ff5a2f] to-[#b91c1c] shadow-md ring-1 ring-white/30" />
                          <div className="h-0 w-0 border-x-[7px] border-t-[5px] border-x-transparent border-t-[#b91c1c]" />
                        </div>
                      )}

                      <div className="relative z-10 pl-3 pt-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider backdrop-blur-xs ${theme.badge}`}
                          >
                            {book.subject}
                          </span>
                          {onDeleteBook && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeleteBook(book.id);
                              }}
                              className="rounded-lg p-1 text-white/65 transition hover:bg-white/20 hover:text-white"
                              title="Remove book"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>

                        <h3 className="mt-5 line-clamp-3 font-serif text-xl font-bold leading-snug text-white drop-shadow-xs">
                          {book.title}
                        </h3>
                        <p className="mt-2 text-xs italic text-white/80">
                          {book.author ?? "GranthAI Edition"}
                        </p>
                      </div>

                      <div className="relative z-10 space-y-3 pl-3">
                        <div>
                          <div className="mb-1 flex items-center justify-between text-[11px] text-white/85">
                            <span className="font-mono">
                              {pagesCount}p{book.hasPdf ? " · PDF" : ""}
                            </span>
                            <span className="inline-flex items-center gap-1">
                              {isBookmarked ? `p.${bookmarkPage} (${readPct}%)` : "Unread"}
                            </span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-white/20">
                            <div
                              className="h-full rounded-full bg-white"
                              style={{ width: `${isBookmarked ? readPct : 6}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/95 px-3 py-2 text-xs font-bold text-[#111226] shadow-xs transition group-hover:bg-white">
                            <BookOpen className="h-3.5 w-3.5 text-[#5b4bff]" />
                            {isBookmarked ? "Resume" : "Read Book"}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectBook(book.id);
                              onOpenStudyStudio(book.id);
                            }}
                            className="rounded-xl bg-black/30 px-3 py-2 text-xs font-semibold text-white ring-1 ring-white/25 transition hover:bg-black/45"
                          >
                            AI Study
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Crisp Page Edge */}
                    <div className="book-pages-edge my-1.5 w-2.5 shrink-0 rounded-r-sm border-y border-r border-[#d4d1e2] shadow-inner" />
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    );
  }

  // OPEN-BOOK 3D PAGE-TURN VIEW
  return (
    <section className="space-y-4">
      {/* Book Reader Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e3e0f0] bg-white/95 px-4 py-3 shadow-xs backdrop-blur-md dark:border-[#2a2c4f] dark:bg-[#121428]/95">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              stopAllAudio();
              setMode("shelf");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#dcd9ec] bg-[#f7f6fc] px-3 py-1.5 text-xs font-bold text-[#111226] transition hover:border-[#5b4bff] dark:border-[#2e3159] dark:bg-[#191b38] dark:text-white"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Shelf
          </button>

          <div>
            <h2 className="font-serif text-base font-bold text-[#111226] dark:text-white">{activeBook?.title}</h2>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#5d5f78] dark:text-[#9fa2c4]">
              <span>
                Pages {leftPageNum + 1}
                {rightRawText ? `–${rightPageNum + 1}` : ""} of {bookPages.length}
              </span>
              <span>·</span>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  goToPage(Number(jumpInput) || 1);
                }}
                className="inline-flex items-center gap-1"
              >
                <span>Go to</span>
                <input
                  type="number"
                  min={1}
                  max={bookPages.length}
                  value={jumpInput}
                  onChange={(e) => setJumpInput(e.target.value)}
                  className="w-12 rounded border border-[#dcd9ec] bg-[#f7f6fc] px-1.5 py-0.5 text-center text-[11px] text-[#111226] outline-none focus:border-[#5b4bff] dark:border-[#2e3159] dark:bg-[#0e1022] dark:text-white"
                />
                <button
                  type="submit"
                  className="rounded bg-[#eeecf9] px-1.5 py-0.5 text-[10px] font-bold text-[#111226] hover:bg-[#e1ddf5] dark:bg-[#23264d] dark:text-white"
                >
                  Go
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 2-Way View Switcher: 3D PDF Book | 3D Text Book */}
          {(pdfBlob || loadingPdfBlob || activeBook?.hasPdf) && (
            <div className="inline-flex rounded-xl border border-[#dcd9ec] bg-[#f6f5fb] p-0.5 text-xs dark:border-[#2e3159] dark:bg-[#0d0e1f]">
              {(
                [
                  { id: "pdf", label: "3D PDF Book" },
                  { id: "book", label: "3D Text Book" },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => setReaderDisplay(v.id)}
                  className={`rounded-lg px-2.5 py-1 font-bold transition ${
                    readerDisplay === v.id
                      ? "bg-[#111226] text-white shadow-xs dark:bg-[#5b4bff]"
                      : "text-[#5d5f78] hover:text-[#111226] dark:text-[#9fa2c4] dark:hover:text-white"
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          )}

          {/* Find in Book */}
          <button
            type="button"
            onClick={() => setShowBookSearch((s) => !s)}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-semibold ${
              showBookSearch
                ? "border-[#111226] bg-[#111226] text-white dark:border-[#5b4bff] dark:bg-[#5b4bff]"
                : "border-[#dcd9ec] bg-[#f6f5fb] text-[#4b4d66] hover:border-[#5b4bff] dark:border-[#2e3159] dark:bg-[#191b38] dark:text-[#cbd0ed]"
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            Find
          </button>

          {/* Reading Lighting Ambiance Switcher */}
          <div className="inline-flex rounded-xl border border-[#dcd9ec] bg-[#f6f5fb] p-0.5 text-xs dark:border-[#2e3159] dark:bg-[#0d0e1f]" title="Reading Lighting">
            {(
              [
                { id: "parchment", label: "Day", icon: Sun },
                { id: "sepia", label: "Tea", icon: Coffee },
                { id: "evening", label: "Night", icon: Moon },
              ] as const
            ).map((l) => {
              const Icon = l.icon;
              return (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => setPaperTheme(l.id)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold transition ${
                    paperTheme === l.id
                      ? "bg-[#111226] text-white shadow-xs dark:bg-[#5b4bff]"
                      : "text-[#5d5f78] hover:text-[#111226] dark:text-[#9fa2c4] dark:hover:text-white"
                  }`}
                >
                  <Icon className="h-3 w-3" />
                  <span className="hidden sm:inline">{l.label}</span>
                </button>
              );
            })}
          </div>

          {/* Font Scale */}
          <div className="inline-flex rounded-xl border border-[#dcd9ec] bg-[#f6f5fb] p-0.5 text-xs dark:border-[#2e3159] dark:bg-[#0d0e1f]">
            {(["sm", "md", "lg"] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontScale(sz)}
                className={`rounded-lg px-2 py-1 font-bold uppercase ${
                  fontScale === sz
                    ? "bg-white text-[#111226] shadow-xs dark:bg-[#23264d] dark:text-white"
                    : "text-[#7c7e98] dark:text-[#9fa2c4]"
                }`}
              >
                {sz === "sm" ? "A-" : sz === "md" ? "A" : "A+"}
              </button>
            ))}
          </div>

          {/* Translate Spread */}
          <div className="flex items-center gap-1.5">
            <select
              value={targetLanguage}
              onChange={(e) => onChangeTargetLanguage(e.target.value as LanguageCode)}
              className="rounded-xl border border-[#dcd9ec] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111226] outline-none dark:border-[#2e3159] dark:bg-[#141630] dark:text-white"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.nativeName}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={translatingSpread || targetLanguage === activeBook?.sourceLanguage}
              onClick={() => void handleTranslateSpread()}
              className="inline-flex items-center gap-1 rounded-xl border border-[#5b4bff]/35 bg-[#f2f0ff] px-3 py-1.5 text-xs font-bold text-[#4a3be0] hover:bg-[#e7e4ff] disabled:opacity-45 dark:bg-[#222052] dark:text-[#c7c0ff] dark:hover:bg-[#2c2a68]"
            >
              {translatingSpread ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Languages className="h-3.5 w-3.5" />
              )}
              Translate Spread
            </button>
          </div>

          {/* On-Demand AI Study with Page-Range Selector */}
          <div className="inline-flex items-center overflow-hidden rounded-xl shadow-xs">
            <button
              type="button"
              onClick={() => setShowAnalyzeRange((v) => !v)}
              className="border border-r-0 border-[#ff5a2f] bg-[#fff1ec] px-2.5 py-1.5 text-xs font-bold text-[#d94119] hover:bg-[#ffe2d8]"
              title="Choose which pages to analyze with AI"
            >
              p.{analyzeFrom}–{analyzeTo} ▾
            </button>
            <button
              type="button"
              disabled={analyzingSpread}
              onClick={() => void handleStudySelectedPages()}
              className="inline-flex items-center gap-1.5 bg-gradient-to-r from-[#ff5a2f] to-[#ff7a45] px-3.5 py-1.5 text-xs font-bold text-white hover:brightness-105 disabled:opacity-60"
            >
              {analyzingSpread ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {analyzingSpread ? "Analyzing..." : "Analyze Pages (AI) →"}
            </button>
          </div>
        </div>
      </div>

      {/* Analysis Page-Range Selector Bar */}
      {showAnalyzeRange && (
        <div className="animate-fade-up flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f3d4c4] bg-[#fffaf6] px-4 py-3 text-xs shadow-xs dark:border-[#3d2b36] dark:bg-[#191528]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#171412] dark:text-white">Select Pages to Analyze (max 10):</span>
            <label className="inline-flex items-center gap-1">
              <span className="text-[#665e56] dark:text-[#9fa2c4]">From</span>
              <input
                type="number"
                min={1}
                max={bookPages.length}
                value={analyzeFrom}
                onChange={(e) => {
                  const nextFrom = Math.max(1, Math.min(bookPages.length, Number(e.target.value) || 1));
                  setAnalyzeFrom(nextFrom);
                  if (analyzeTo < nextFrom) setAnalyzeTo(nextFrom);
                  if (analyzeTo - nextFrom + 1 > 10) setAnalyzeTo(Math.min(bookPages.length, nextFrom + 9));
                }}
                className="w-14 rounded-lg border border-[#dfd7cb] bg-white px-2 py-1 text-center font-mono font-semibold outline-none focus:border-[#e05a1f] dark:border-[#2e3159] dark:bg-[#0e1022] dark:text-white"
              />
            </label>
            <label className="inline-flex items-center gap-1">
              <span className="text-[#665e56] dark:text-[#9fa2c4]">To</span>
              <input
                type="number"
                min={analyzeFrom}
                max={Math.min(bookPages.length, analyzeFrom + 9)}
                value={analyzeTo}
                onChange={(e) => {
                  const raw = Number(e.target.value) || analyzeFrom;
                  setAnalyzeTo(Math.max(analyzeFrom, Math.min(bookPages.length, analyzeFrom + 9, raw)));
                }}
                className="w-14 rounded-lg border border-[#dfd7cb] bg-white px-2 py-1 text-center font-mono font-semibold outline-none focus:border-[#e05a1f] dark:border-[#2e3159] dark:bg-[#0e1022] dark:text-white"
              />
            </label>
            <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#b84210] ring-1 ring-[#f3d4c4] dark:bg-[#231932] dark:text-[#ff9c70] dark:ring-[#4a2b3d]">
              {analyzeTo - analyzeFrom + 1} page{analyzeTo > analyzeFrom ? "s" : ""} · ~₹0.015
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setAnalyzeFrom(leftPageNum + 1);
                setAnalyzeTo(Math.min(bookPages.length, rightRawText ? rightPageNum + 1 : leftPageNum + 1));
              }}
              className="rounded-lg border border-[#dfd7cb] bg-white px-2.5 py-1 font-semibold text-[#524a42] hover:border-[#e05a1f] dark:border-[#2e3159] dark:bg-[#141630] dark:text-[#cbd0ed]"
            >
              This Spread
            </button>
            <button
              type="button"
              onClick={() => {
                const start = leftPageNum + 1;
                setAnalyzeFrom(start);
                setAnalyzeTo(Math.min(bookPages.length, start + 4));
              }}
              className="rounded-lg border border-[#dfd7cb] bg-white px-2.5 py-1 font-semibold text-[#524a42] hover:border-[#e05a1f] dark:border-[#2e3159] dark:bg-[#141630] dark:text-[#cbd0ed]"
            >
              Next 5 Pages
            </button>
            <button
              type="button"
              disabled={analyzingSpread}
              onClick={() => void handleStudySelectedPages(analyzeFrom, analyzeTo)}
              className="rounded-lg bg-[#e05a1f] px-3 py-1 font-bold text-white hover:bg-[#c84d17] disabled:opacity-50"
            >
              Run Analysis
            </button>
          </div>
        </div>
      )}

      {/* In-Book Search Drawer */}
      {showBookSearch && (
        <div className="animate-fade-up rounded-2xl border border-[#e4dcd0] bg-white p-4 shadow-xs dark:border-[#2a2c4f] dark:bg-[#121428]">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-[#8a7f73]" />
            <input
              type="text"
              autoFocus
              value={bookSearch}
              onChange={(e) => setBookSearch(e.target.value)}
              placeholder="Search keywords across all pages of this book..."
              className="flex-1 bg-transparent text-xs outline-none dark:text-white"
            />
            {bookSearch && (
              <button
                type="button"
                onClick={() => setBookSearch("")}
                className="text-xs font-semibold text-[#7a7167] dark:text-[#9fa2c4]"
              >
                Clear
              </button>
            )}
          </div>
          {searchMatches.length > 0 && (
            <div className="mt-3 grid max-h-40 gap-2 overflow-y-auto sm:grid-cols-2">
              {searchMatches.map((m, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => goToPage(m.pageNum)}
                  className="rounded-xl border border-[#efe8de] bg-[#faf7f2] px-3 py-2 text-left text-xs hover:border-[#e05a1f] dark:border-[#2a2c4f] dark:bg-[#181a36]"
                >
                  <span className="font-mono font-bold text-[#e05a1f]">Page {m.pageNum}:</span>{" "}
                  <span className="text-[#524a42] dark:text-[#cbd0ed]">...{m.snippet}...</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3D Original PDF Book View OR 3D Text Book */}
      {readerDisplay === "pdf" && loadingPdfBlob ? (
        <div className="flex h-[520px] flex-col items-center justify-center rounded-3xl border border-[#e3e0f0] bg-white/90 text-sm text-[#5d5f78] dark:border-[#2a2c4f] dark:bg-[#121428] dark:text-[#cbd0ed]">
          <Loader2 className="mb-3 h-7 w-7 animate-spin text-[#5b4bff]" />
          <p className="font-semibold">Loading 3D PDF Book ({activeBook?.pdfFileName ?? activeBook?.title})...</p>
          <p className="mt-1 text-xs opacity-75">Caching locally in your browser so next open is instant.</p>
        </div>
      ) : pdfBlob && readerDisplay === "pdf" ? (
        <div className="space-y-3">
          {pdfBlobUrl && (
            <div className="flex items-center justify-between px-1 text-xs text-[#665e56] dark:text-[#9fa2c4]">
              <span>
                3D Original PDF Spread · <strong className="text-[#171412] dark:text-white">{activeBook?.pdfFileName ?? activeBook?.title}</strong>
              </span>
              <a
                href={pdfBlobUrl}
                download={activeBook?.pdfFileName ?? `${activeBook?.title ?? "book"}.pdf`}
                className="rounded-xl border border-[#dfd7cb] bg-white px-3 py-1 font-semibold text-[#171412] hover:border-[#e05a1f] dark:border-[#2e3159] dark:bg-[#141630] dark:text-white"
              >
                Download Original PDF
              </a>
            </div>
          )}
          <PdfBookSpread
            pdfBlob={pdfBlob}
            bookTitle={activeBook?.title ?? "PDF Book"}
            subject={activeBook?.subject ?? "Original PDF"}
            spreadIndex={safeSpread}
            lighting={paperTheme}
            onSpreadChange={(next) => {
              setSpreadIndex(next);
              if (activeBook) onUpdateBook({ ...activeBook, lastReadSpread: next });
            }}
            onStudySpread={() => void handleStudySelectedPages()}
          />
        </div>
      ) : (
        /* 3D Hardcover Open Book */
        <div className="book-perspective animate-book-bloom relative mx-auto max-w-[1160px]">
          <div className="relative rounded-[30px] bg-gradient-to-b from-[#1a1b38] via-[#13142b] to-[#0c0d1c] p-3.5 shadow-[0_28px_65px_-14px_rgba(17,18,38,0.52)] ring-1 ring-white/15 sm:p-5">
            {/* Realistic Stacked Page Edges */}
            <div className="book-pages-edge pointer-events-none absolute inset-y-6 left-2 hidden w-2 rounded-l-md opacity-85 sm:block" />
            <div className="book-pages-edge pointer-events-none absolute inset-y-6 right-2 hidden w-2 rounded-r-md opacity-85 sm:block" />

            {/* Satin Bookmark Ribbon */}
            <div
              className="animate-ribbon-sway pointer-events-none absolute top-0 left-1/2 z-30 hidden -translate-x-1/2 md:flex flex-col items-center"
              title={`${Math.round(((rightText ? rightPageNum + 1 : leftPageNum + 1) / Math.max(1, bookPages.length)) * 100)}% read`}
            >
              <div className="h-11 w-4 rounded-b-sm bg-gradient-to-b from-[#ff5a2f] via-[#e13f18] to-[#b91c1c] shadow-md ring-1 ring-white/35" />
              <div className="h-0 w-0 border-x-[8px] border-t-[6px] border-x-transparent border-t-[#b91c1c]" />
            </div>

            <div
              className={`relative overflow-hidden rounded-2xl border shadow-inner transition-colors duration-300 ${
                paperTheme === "sepia"
                  ? "border-[#d8c7ab] bg-[#f4ebd8] text-[#261f18]"
                  : paperTheme === "evening"
                    ? "border-[#2f3054] bg-[#16172c] text-[#e6e7f7]"
                    : "border-[#dedbef] bg-[#fffefb] text-[#14162b]"
              }`}
            >
              <div className="grid min-h-[540px] md:grid-cols-2">
                {/* LEFT PAGE */}
                <div
                  className={`${paperTheme === "evening" ? "book-gutter-left-dark border-[#3a2f26]" : "book-gutter-left border-[#e8dfd2]"} relative flex flex-col justify-between border-b p-7 sm:p-10 md:border-r md:border-b-0`}
                >
                  <div>
                    <div className="mb-5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-widest text-[#94897c]">
                      <span className="truncate">{activeBook?.title}</span>
                      <button
                        type="button"
                        onClick={() => void handleSpeakPage("left")}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#f4efe7] px-2 py-0.5 text-[10px] font-bold text-[#524a42] hover:text-[#e05a1f]"
                      >
                        {speakingPage === "left" ? (
                          <>
                            <Square className="h-2.5 w-2.5 fill-current text-red-600" /> Stop
                          </>
                        ) : (
                          <>
                            <Volume2 className="h-3 w-3 text-[#e05a1f]" /> Read
                          </>
                        )}
                      </button>
                    </div>

                    <div
                      className={`max-h-[430px] overflow-y-auto pr-2 font-serif whitespace-pre-line ${textSizeClass} ${
                        leftPageNum === 0
                          ? "first-letter:float-left first-letter:mr-2.5 first-letter:font-serif first-letter:text-5xl first-letter:font-bold first-letter:leading-[0.88] first-letter:text-[#d9531e]"
                          : ""
                      }`}
                    >
                      {leftText}
                    </div>
                  </div>

                  <div className="mt-6 flex items-center justify-between pt-3 text-xs text-[#8a7f73]">
                    <button
                      type="button"
                      disabled={safeSpread === 0 || Boolean(flipDirection)}
                      onClick={() => triggerPageTurn("prev")}
                      className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-semibold transition disabled:opacity-30 ${
                        paperTheme === "evening"
                          ? "text-[#dfd4c5] hover:bg-white/10"
                          : "text-[#524a42] hover:bg-[#f2ece3]"
                      }`}
                    >
                      <ChevronLeft className="h-4 w-4" /> Prev Page
                    </button>
                    <span className="font-mono text-[11px]">Page {leftPageNum + 1}</span>
                  </div>
                </div>

                {/* RIGHT PAGE */}
                <div
                  className={`${paperTheme === "evening" ? "book-gutter-right-dark" : "book-gutter-right"} relative flex flex-col justify-between p-7 sm:p-10`}
                >
                  <div>
                    <div className="mb-5 flex items-center justify-between text-[11px] font-semibold uppercase tracking-widest text-[#94897c]">
                      <span>{activeBook?.subject}</span>
                      {rightText && (
                        <button
                          type="button"
                          onClick={() => void handleSpeakPage("right")}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#f4efe7] px-2 py-0.5 text-[10px] font-bold text-[#524a42] hover:text-[#e05a1f]"
                        >
                          {speakingPage === "right" ? (
                            <>
                              <Square className="h-2.5 w-2.5 fill-current text-red-600" /> Stop
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3 w-3 text-[#e05a1f]" /> Read
                            </>
                          )}
                        </button>
                      )}
                    </div>

                    {rightText ? (
                      <div
                        className={`max-h-[430px] overflow-y-auto pr-2 font-serif whitespace-pre-line ${textSizeClass}`}
                      >
                        {rightText}
                      </div>
                    ) : (
                      <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[#e4dcd0] bg-[#faf7f2] p-6 text-center text-[#171412]">
                        <Sparkles className="mb-2 h-6 w-6 text-[#e05a1f]" />
                        <p className="font-serif text-base font-bold text-[#171412]">
                          End of Book
                        </p>
                        <p className="mt-1 text-xs text-[#665e56]">
                          Ready to generate flashcards, key takeaways &amp; test your voice recall?
                        </p>
                        <button
                          type="button"
                          onClick={() => void handleStudySelectedPages()}
                          className="mt-3 rounded-xl bg-[#e05a1f] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#c84d17]"
                        >
                          Study Selected Pages (AI) →
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex items-center justify-between pt-3 text-xs text-[#8a7f73]">
                    <span className="font-mono text-[11px]">
                      {rightText ? `Page ${rightPageNum + 1}` : ""}
                    </span>
                    <button
                      type="button"
                      disabled={safeSpread >= totalSpreads - 1 || Boolean(flipDirection)}
                      onClick={() => triggerPageTurn("next")}
                      className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-semibold transition disabled:opacity-30 ${
                        paperTheme === "evening"
                          ? "text-[#dfd4c5] hover:bg-white/10"
                          : "text-[#524a42] hover:bg-[#f2ece3]"
                      }`}
                    >
                      Next Page <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-px -translate-x-1/2 bg-[#d6cbbd] shadow-[0_0_20px_rgba(23,20,18,0.28)] md:block" />

              {/* 3D Animated Page-Turn Leaf */}
              {flipDirection === "next" && (
                <div className="animate-page-next pointer-events-none absolute inset-y-0 right-0 z-20 hidden w-1/2 border-l border-[#dfd5c7] bg-[#fdfaf3] p-10 text-[#1e1a17]/75 md:block">
                  <div className="backface-hidden font-serif whitespace-pre-line text-[15px] leading-7">
                    {rightRawText.slice(0, 900)}
                  </div>
                  <div className="backface-hidden rotate-y-180 absolute inset-0 bg-[#f6f0e4] p-10" />
                </div>
              )}

              {flipDirection === "prev" && (
                <div className="animate-page-prev pointer-events-none absolute inset-y-0 left-0 z-20 hidden w-1/2 border-r border-[#dfd5c7] bg-[#fdfaf3] p-10 text-[#1e1a17]/75 md:block">
                  <div className="backface-hidden font-serif whitespace-pre-line text-[15px] leading-7">
                    {leftRawText.slice(0, 900)}
                  </div>
                  <div className="backface-hidden rotate-y-180 absolute inset-0 bg-[#f6f0e4] p-10" />
                </div>
              )}
            </div>
          </div>

          {/* Scrubber Slider with Live Reading Progress */}
          {totalSpreads > 1 && (
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-[#e3e0f0] bg-[#fffdf9] px-4 py-2.5 shadow-2xs dark:border-[#2a2c4f] dark:bg-[#121428]">
              <span className="font-mono text-[11px] font-semibold text-[#5d5f78] dark:text-[#9fa2c4]">p.1</span>
              <input
                type="range"
                min={0}
                max={totalSpreads - 1}
                value={safeSpread}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setSpreadIndex(idx);
                  if (activeBook) onUpdateBook({ ...activeBook, lastReadSpread: idx });
                }}
                className="flex-1 accent-[#5b4bff]"
              />
              <span className="rounded-full bg-[#fff0e6] px-2 py-0.5 font-mono text-[10px] font-bold text-[#c24514] dark:bg-[#2a1a28] dark:text-[#ff9c70]">
                {Math.round(((rightText ? rightPageNum + 1 : leftPageNum + 1) / Math.max(1, bookPages.length)) * 100)}%
              </span>
              <span className="font-mono text-[11px] font-semibold text-[#5d5f78] dark:text-[#9fa2c4]">
                p.{bookPages.length}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
