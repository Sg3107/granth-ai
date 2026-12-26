"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  FileUp,
  Languages,
  Library,
  Loader2,
  Plus,
  Search,
  Sparkles,
  Square,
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
    bg: "from-[#144533] via-[#1c5c44] to-[#0f3326]",
    spine: "bg-[#0c291e]",
    badge: "bg-emerald-300/20 text-emerald-100",
  },
  indigo: {
    bg: "from-[#1f2952] via-[#2b386e] to-[#161e3d]",
    spine: "bg-[#111730]",
    badge: "bg-indigo-300/20 text-indigo-100",
  },
  saffron: {
    bg: "from-[#8f3310] via-[#b84317] to-[#662209]",
    spine: "bg-[#541b07]",
    badge: "bg-amber-300/20 text-amber-100",
  },
  plum: {
    bg: "from-[#4a1e4b] via-[#632964] to-[#341335]",
    spine: "bg-[#290e2a]",
    badge: "bg-fuchsia-300/20 text-fuchsia-100",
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
  const [showImporter, setShowImporter] = useState(false);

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
  const [flipDirection, setFlipDirection] = useState<"next" | "prev" | null>(null);
  const [fontScale, setFontScale] = useState<"sm" | "md" | "lg">("md");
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

  // Load original PDF Blob from IndexedDB when opening a PDF-backed book
  useEffect(() => {
    let active = true;
    let createdUrl: string | null = null;

    if (!activeBook?.hasPdf) {
      setPdfBlob(null);
      setPdfBlobUrl(null);
      setReaderDisplay("book");
      return;
    }

    void loadPdfFileFromIdb(activeBook.id).then((blob) => {
      if (!active) return;
      if (blob) {
        createdUrl = URL.createObjectURL(blob);
        setPdfBlob(blob);
        setPdfBlobUrl(createdUrl);
      } else {
        setPdfBlob(null);
        setPdfBlobUrl(null);
      }
    });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [activeBook?.id, activeBook?.hasPdf]);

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
            input: txt.slice(0, 1400),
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
    return (
      <section className="space-y-6">
        {/* Bookshelf Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-3xl border border-[#e4dcd0] bg-white px-6 py-5 shadow-xs">
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e05a1f] to-[#f07d38] text-white shadow-sm">
              <Library className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-serif text-2xl font-bold text-[#171412]">
                Your GranthAI Bookshelf
              </h2>
              <p className="text-xs text-[#665e56]">
                Load full PDFs (all pages, ₹0) to read from cover to cover, then tap AI whenever you want cards, key takeaways, or voice recall.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-[#8a7f73]" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter books or subjects..."
                className="w-56 rounded-full border border-[#dfd7cb] bg-[#faf7f2] py-1.5 pr-3 pl-8 text-xs outline-none focus:border-[#e05a1f] focus:bg-white"
              />
            </div>

            <button
              type="button"
              onClick={() => setShowImporter((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#171412] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:-translate-y-0.5 hover:bg-[#2d2723]"
            >
              {showImporter ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
              {showImporter ? "Close Importer" : "Import Full PDF / Book"}
            </button>
          </div>
        </div>

        {/* Book Importer Drawer */}
        {showImporter && (
          <div className="animate-fade-up rounded-3xl border border-[#e4dcd0] bg-white p-6 shadow-sm">
            <div className="grid gap-5 lg:grid-cols-12">
              <div
                onClick={() => fileRef.current?.click()}
                className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#d8cec0] bg-[#faf7f2] p-6 text-center transition hover:border-[#e05a1f] hover:bg-[#fff7f2] lg:col-span-5"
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
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff0e8] text-[#e05a1f]">
                  <FileUp className="h-6 w-6" />
                </div>
                <p className="text-sm font-bold text-[#171412]">Drop Your Full PDF Book Here</p>
                <p className="mt-1 text-xs text-[#665e56]">
                  Extracts <strong>every page</strong> locally at <strong className="text-emerald-700">₹0.00</strong> and saves to your browser library.
                </p>

                <div
                  onClick={(e) => e.stopPropagation()}
                  className="mt-4 w-full space-y-2 rounded-xl bg-white p-3 text-left text-xs ring-1 ring-[#e4dcd0]"
                >
                  <label className="flex cursor-pointer items-center gap-2 font-semibold text-[#171412]">
                    <input
                      type="checkbox"
                      checked={loadFullPdf && ocrMode === "auto"}
                      onChange={(e) => {
                        setLoadFullPdf(e.target.checked);
                        if (e.target.checked) setOcrMode("auto");
                      }}
                      className="accent-[#e05a1f]"
                    />
                    Load Full PDF (All Pages · ₹0 Local)
                  </label>

                  {(!loadFullPdf || ocrMode === "force-ocr") && (
                    <div className="flex flex-wrap items-center gap-2 pt-1">
                      <span className="font-semibold text-[#524a42]">Pages:</span>
                      <input
                        type="number"
                        min={1}
                        value={startPage}
                        onChange={(e) => setStartPage(Math.max(1, Number(e.target.value) || 1))}
                        className="w-12 rounded border border-[#dfd7cb] px-1.5 py-0.5 text-center font-mono"
                      />
                      <span>–</span>
                      <input
                        type="number"
                        min={startPage}
                        value={endPage}
                        onChange={(e) =>
                          setEndPage(Math.max(startPage, Number(e.target.value) || startPage))
                        }
                        className="w-12 rounded border border-[#dfd7cb] px-1.5 py-0.5 text-center font-mono"
                      />
                      <select
                        value={ocrMode}
                        onChange={(e) => setOcrMode(e.target.value as "auto" | "force-ocr")}
                        className="rounded border border-[#dfd7cb] bg-[#faf7f2] px-2 py-0.5 text-[11px]"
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
                    className="rounded-xl border border-[#dfd7cb] px-3 py-2 text-xs outline-none focus:border-[#e05a1f]"
                  />
                  <input
                    type="text"
                    placeholder="Author / Source"
                    value={importAuthor}
                    onChange={(e) => setImportAuthor(e.target.value)}
                    className="rounded-xl border border-[#dfd7cb] px-3 py-2 text-xs outline-none focus:border-[#e05a1f]"
                  />
                  <input
                    type="text"
                    placeholder="Subject tag"
                    value={importSubject}
                    onChange={(e) => setImportSubject(e.target.value)}
                    className="rounded-xl border border-[#dfd7cb] px-3 py-2 text-xs outline-none focus:border-[#e05a1f]"
                  />
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="font-semibold text-[#524a42]">Cover Color:</span>
                  {(["saffron", "emerald", "indigo", "plum"] as const).map((theme) => (
                    <button
                      key={theme}
                      type="button"
                      onClick={() => setImportTheme(theme)}
                      className={`h-6 w-6 rounded-full bg-gradient-to-br ${COVER_STYLES[theme].bg} ${
                        importTheme === theme ? "ring-2 ring-[#171412] ring-offset-2" : ""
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
                  className="w-full rounded-xl border border-[#dfd7cb] bg-[#fcfaf7] p-3 text-xs leading-relaxed outline-none focus:border-[#e05a1f]"
                />

                {importStatus && (
                  <p className="flex items-center gap-1.5 text-xs font-medium text-[#b84210]">
                    {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {importStatus}
                  </p>
                )}
                {importError && <p className="text-xs font-semibold text-red-600">{importError}</p>}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-[#7a7167]">
                    No AI tokens used on book import. Run AI only on pages you choose!
                  </span>
                  <button
                    type="button"
                    disabled={importing}
                    onClick={() => void handleCreateBookZeroCost()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#e05a1f] px-4 py-2 text-xs font-bold text-white shadow-xs hover:bg-[#c84d17] disabled:opacity-50"
                  >
                    <BookOpen className="h-3.5 w-3.5" />
                    Add Book & Read Now (₹0)
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 3D Bookshelf Grid */}
        <div className="rounded-3xl border border-[#dfd5c7] bg-gradient-to-b from-[#efe8dc] to-[#e4dac9] p-6 shadow-inner">
          {filteredBooks.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#cfc3b2] bg-[#faf7f2]/80 px-6 py-14 text-center">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#fff0e8] text-[#e05a1f]">
                <BookOpen className="h-6 w-6" />
              </div>
              <h3 className="font-serif text-xl font-bold text-[#171412]">
                {books.length === 0 ? "Your Bookshelf Is Empty" : "No Matching Books"}
              </h3>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-[#665e56]">
                {books.length === 0
                  ? "Import any PDF book or study notes from your computer to read in 3D with page-turn animations and analyze any page range with Sarvam AI."
                  : "No uploaded books matched your search filter."}
              </p>
              {books.length === 0 && (
                <button
                  type="button"
                  onClick={() => setShowImporter(true)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#e05a1f] px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#c84d17]"
                >
                  <Plus className="h-4 w-4" />
                  Import Your First Book / PDF
                </button>
              )}
            </div>
          ) : (
            <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
              {filteredBooks.map((book) => {
                const theme = COVER_STYLES[book.coverTheme ?? "saffron"];
                const pagesCount =
                  book.pages?.length ?? paginateTextIntoBookPages(book.originalText).length;
                const bookmarkPage = (book.lastReadSpread ?? 0) * 2 + 1;

                return (
                  <div
                    key={book.id}
                    onClick={() => openBook(book)}
                    className="group relative flex h-80 cursor-pointer flex-col justify-between overflow-hidden rounded-r-2xl rounded-l-md bg-gradient-to-br p-5 text-white shadow-[8px_12px_24px_-8px_rgba(23,20,18,0.45)] transition duration-300 hover:-translate-y-2 hover:shadow-[12px_18px_32px_-8px_rgba(23,20,18,0.55)]"
                  >
                    <div className={`absolute inset-0 bg-gradient-to-br ${theme.bg}`} />
                    <div className={`absolute inset-y-0 left-0 w-4 ${theme.spine} opacity-90`} />
                    <div className="absolute inset-y-0 left-4 w-1 bg-white/15" />

                    <div className="relative z-10 pl-3">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${theme.badge}`}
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
                            className="rounded-lg p-1 text-white/60 hover:bg-white/15 hover:text-white"
                            title="Remove book"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <h3 className="mt-4 font-serif text-xl font-bold leading-snug text-[#fffaf2] drop-shadow-xs">
                        {book.title}
                      </h3>
                      <p className="mt-1.5 text-xs text-white/75">{book.author ?? "GranthAI Volume"}</p>
                    </div>

                    <div className="relative z-10 space-y-3 pl-3">
                      <div className="flex items-center justify-between border-t border-white/15 pt-3 text-[11px] text-white/80">
                        <span>
                          {pagesCount} pages{book.hasPdf ? " · PDF+Text" : ""}
                        </span>
                        <span>
                          {bookmarkPage > 1 ? `Bookmark: p.${bookmarkPage}` : "Unread"}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-white/95 px-3 py-2 text-xs font-bold text-[#171412] transition group-hover:bg-white">
                          <BookOpen className="h-3.5 w-3.5 text-[#e05a1f]" />
                          {bookmarkPage > 1 ? "Resume Book" : "Open Book"}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectBook(book.id);
                            onOpenStudyStudio(book.id);
                          }}
                          className="rounded-xl bg-black/25 px-3 py-2 text-xs font-semibold text-white ring-1 ring-white/25 hover:bg-black/40"
                        >
                          AI Study
                        </button>
                      </div>
                    </div>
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
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#e4dcd0] bg-white px-4 py-3 shadow-xs">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => {
              stopAllAudio();
              setMode("shelf");
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfd7cb] bg-[#faf7f2] px-3 py-1.5 text-xs font-bold text-[#171412] hover:border-[#e05a1f]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Shelf
          </button>

          <div>
            <h2 className="font-serif text-base font-bold text-[#171412]">{activeBook?.title}</h2>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#7a7167]">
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
                  className="w-12 rounded border border-[#dfd7cb] bg-[#faf7f2] px-1.5 py-0.5 text-center text-[11px] text-[#171412] outline-none focus:border-[#e05a1f]"
                />
                <button
                  type="submit"
                  className="rounded bg-[#f4efe7] px-1.5 py-0.5 text-[10px] font-bold text-[#171412] hover:bg-[#e8e0d4]"
                >
                  Go
                </button>
              </form>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* 2-Way View Switcher: 3D PDF Book | 3D Text Book */}
          {pdfBlob && (
            <div className="inline-flex rounded-xl border border-[#dfd7cb] bg-[#faf7f2] p-0.5 text-xs">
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
                      ? "bg-[#171412] text-white shadow-xs"
                      : "text-[#5c534a] hover:text-[#171412]"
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
                ? "border-[#171412] bg-[#171412] text-white"
                : "border-[#dfd7cb] bg-[#faf7f2] text-[#524a42] hover:border-[#e05a1f]"
            }`}
          >
            <Search className="h-3.5 w-3.5" />
            Find
          </button>

          {/* Font Scale */}
          <div className="inline-flex rounded-xl border border-[#dfd7cb] bg-[#faf7f2] p-0.5 text-xs">
            {(["sm", "md", "lg"] as const).map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => setFontScale(sz)}
                className={`rounded-lg px-2 py-1 font-bold uppercase ${
                  fontScale === sz ? "bg-white text-[#171412] shadow-xs" : "text-[#7a7167]"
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
              className="rounded-xl border border-[#dfd7cb] bg-white px-2.5 py-1.5 text-xs font-medium text-[#171412] outline-none"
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
              className="inline-flex items-center gap-1 rounded-xl border border-[#e05a1f]/40 bg-[#fff0e8] px-3 py-1.5 text-xs font-bold text-[#c84d17] hover:bg-[#fde2d4] disabled:opacity-45"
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
              className="border border-r-0 border-[#e05a1f] bg-[#fff0e8] px-2.5 py-1.5 text-xs font-bold text-[#c84d17] hover:bg-[#fde2d4]"
              title="Choose which pages to analyze with AI"
            >
              p.{analyzeFrom}–{analyzeTo} ▾
            </button>
            <button
              type="button"
              disabled={analyzingSpread}
              onClick={() => void handleStudySelectedPages()}
              className="inline-flex items-center gap-1.5 bg-[#e05a1f] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#c84d17] disabled:opacity-60"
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
        <div className="animate-fade-up flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#f3d4c4] bg-[#fffaf6] px-4 py-3 text-xs shadow-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold text-[#171412]">Select Pages to Analyze (max 10):</span>
            <label className="inline-flex items-center gap-1">
              <span className="text-[#665e56]">From</span>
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
                className="w-14 rounded-lg border border-[#dfd7cb] bg-white px-2 py-1 text-center font-mono font-semibold outline-none focus:border-[#e05a1f]"
              />
            </label>
            <label className="inline-flex items-center gap-1">
              <span className="text-[#665e56]">To</span>
              <input
                type="number"
                min={analyzeFrom}
                max={Math.min(bookPages.length, analyzeFrom + 9)}
                value={analyzeTo}
                onChange={(e) => {
                  const raw = Number(e.target.value) || analyzeFrom;
                  setAnalyzeTo(Math.max(analyzeFrom, Math.min(bookPages.length, analyzeFrom + 9, raw)));
                }}
                className="w-14 rounded-lg border border-[#dfd7cb] bg-white px-2 py-1 text-center font-mono font-semibold outline-none focus:border-[#e05a1f]"
              />
            </label>
            <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-semibold text-[#b84210] ring-1 ring-[#f3d4c4]">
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
              className="rounded-lg border border-[#dfd7cb] bg-white px-2.5 py-1 font-semibold text-[#524a42] hover:border-[#e05a1f]"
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
              className="rounded-lg border border-[#dfd7cb] bg-white px-2.5 py-1 font-semibold text-[#524a42] hover:border-[#e05a1f]"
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
        <div className="animate-fade-up rounded-2xl border border-[#e4dcd0] bg-white p-4 shadow-xs">
          <div className="flex items-center gap-2">
            <Search className="h-4 w-4 text-[#8a7f73]" />
            <input
              type="text"
              autoFocus
              value={bookSearch}
              onChange={(e) => setBookSearch(e.target.value)}
              placeholder="Search keywords across all pages of this book..."
              className="flex-1 text-xs outline-none"
            />
            {bookSearch && (
              <button
                type="button"
                onClick={() => setBookSearch("")}
                className="text-xs font-semibold text-[#7a7167]"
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
                  className="rounded-xl border border-[#efe8de] bg-[#faf7f2] px-3 py-2 text-left text-xs hover:border-[#e05a1f]"
                >
                  <span className="font-mono font-bold text-[#e05a1f]">Page {m.pageNum}:</span>{" "}
                  <span className="text-[#524a42]">...{m.snippet}...</span>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* 3D Original PDF Book View OR 3D Text Book */}
      {pdfBlob && readerDisplay === "pdf" ? (
        <div className="space-y-3">
          {pdfBlobUrl && (
            <div className="flex items-center justify-between px-1 text-xs text-[#665e56]">
              <span>
                3D Original PDF Spread · <strong className="text-[#171412]">{activeBook?.pdfFileName ?? activeBook?.title}</strong>
              </span>
              <a
                href={pdfBlobUrl}
                download={activeBook?.pdfFileName ?? `${activeBook?.title ?? "book"}.pdf`}
                className="rounded-xl border border-[#dfd7cb] bg-white px-3 py-1 font-semibold text-[#171412] hover:border-[#e05a1f]"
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
            onSpreadChange={(next) => {
              setSpreadIndex(next);
              if (activeBook) onUpdateBook({ ...activeBook, lastReadSpread: next });
            }}
            onStudySpread={() => void handleStudySelectedPages()}
          />
        </div>
      ) : (
        /* 3D Hardcover Open Book */
        <div className="book-perspective relative mx-auto max-w-[1160px]">
          <div className="relative rounded-[28px] bg-gradient-to-b from-[#332720] to-[#231a15] p-3 shadow-[0_24px_60px_-15px_rgba(23,20,18,0.45)] sm:p-5">
            <div className="relative overflow-hidden rounded-2xl border border-[#d6cbbd] bg-[#fdfaf3] shadow-inner">
              <div className="grid min-h-[540px] md:grid-cols-2">
                {/* LEFT PAGE */}
                <div className="book-gutter-left relative flex flex-col justify-between border-b border-[#e8dfd2] p-7 sm:p-10 md:border-r md:border-b-0">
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
                      className={`max-h-[430px] overflow-y-auto pr-2 font-serif text-[#1e1a17] whitespace-pre-line ${textSizeClass} ${
                        leftPageNum === 0
                          ? "first-letter:float-left first-letter:mr-2.5 first-letter:font-serif first-letter:text-5xl first-letter:font-bold first-letter:leading-[0.88] first-letter:text-[#e05a1f]"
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
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-semibold text-[#524a42] transition hover:bg-[#f2ece3] disabled:opacity-30"
                    >
                      <ChevronLeft className="h-4 w-4" /> Prev Page
                    </button>
                    <span className="font-mono text-[11px]">Page {leftPageNum + 1}</span>
                  </div>
                </div>

                {/* RIGHT PAGE */}
                <div className="book-gutter-right relative flex flex-col justify-between p-7 sm:p-10">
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
                        className={`max-h-[430px] overflow-y-auto pr-2 font-serif text-[#1e1a17] whitespace-pre-line ${textSizeClass}`}
                      >
                        {rightText}
                      </div>
                    ) : (
                      <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-[#e4dcd0] bg-[#faf7f2] p-6 text-center">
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
                      className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-semibold text-[#524a42] transition hover:bg-[#f2ece3] disabled:opacity-30"
                    >
                      Next Page <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="pointer-events-none absolute inset-y-0 left-1/2 hidden w-px -translate-x-1/2 bg-[#d6cbbd] shadow-[0_0_18px_rgba(23,20,18,0.22)] md:block" />

              {/* 3D Animated Page-Turn Leaf */}
              {flipDirection === "next" && (
                <div className="animate-page-next pointer-events-none absolute inset-y-0 right-0 z-20 hidden w-1/2 border-l border-[#dfd5c7] bg-[#fdfaf3] p-10 md:block">
                  <div className="backface-hidden font-serif text-[#1e1a17]/70 whitespace-pre-line text-[15px] leading-7">
                    {rightRawText.slice(0, 900)}
                  </div>
                  <div className="backface-hidden rotate-y-180 absolute inset-0 bg-[#f6f0e4] p-10" />
                </div>
              )}

              {flipDirection === "prev" && (
                <div className="animate-page-prev pointer-events-none absolute inset-y-0 left-0 z-20 hidden w-1/2 border-r border-[#dfd5c7] bg-[#fdfaf3] p-10 md:block">
                  <div className="backface-hidden font-serif text-[#1e1a17]/70 whitespace-pre-line text-[15px] leading-7">
                    {leftRawText.slice(0, 900)}
                  </div>
                  <div className="backface-hidden rotate-y-180 absolute inset-0 bg-[#f6f0e4] p-10" />
                </div>
              )}
            </div>
          </div>

          {/* Scrubber Slider for Fast Multi-Page Navigation */}
          {totalSpreads > 1 && (
            <div className="mt-3 flex items-center gap-3 rounded-2xl border border-[#e4dcd0] bg-white px-4 py-2">
              <span className="font-mono text-[11px] font-semibold text-[#7a7167]">p.1</span>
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
                className="flex-1 accent-[#e05a1f]"
              />
              <span className="font-mono text-[11px] font-semibold text-[#7a7167]">
                p.{bookPages.length}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
