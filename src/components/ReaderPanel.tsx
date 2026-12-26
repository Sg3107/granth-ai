"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Columns2,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  Languages,
  LayoutList,
  Lightbulb,
  Loader2,
  Plus,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { PdfBookSpread } from "@/components/PdfBookSpread";
import { speakTextWithBulbul, stopAllAudio } from "@/lib/audio";
import { loadPdfFileFromIdb, savePdfFileToIdb } from "@/lib/idb";
import {
  SUPPORTED_LANGUAGES,
  type Chapter,
  type ConceptNode,
  type GeneratedFlashcardDraft,
  type KeyTakeaway,
  type LanguageCode,
  type TelemetryEntry,
  type TranslationStyle,
} from "@/lib/types";

interface ReaderPanelProps {
  chapter: Chapter;
  targetLanguage: LanguageCode;
  onChangeTargetLanguage: (lang: LanguageCode) => void;
  onUpdateChapter: (updated: Chapter) => void;
  onAddChapter: (created: Chapter) => void;
  onTelemetry: (entry: TelemetryEntry) => void;
  blurForRecall: boolean;
  onToggleBlur: () => void;
  onAddStarterCards?: (chapter: Chapter, drafts: GeneratedFlashcardDraft[]) => void;
}

const QUICK_LANGUAGES: LanguageCode[] = ["en-IN", "hi-IN", "te-IN", "ta-IN", "kn-IN"];

function renderHighlightedParagraph(text: string, activeConcept: ConceptNode | null) {
  if (!activeConcept || activeConcept.keyTerms.length === 0) {
    return text;
  }
  const escaped = activeConcept.keyTerms
    .filter((t) => t.trim().length > 1)
    .map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (escaped.length === 0) return text;

  const regex = new RegExp(`(${escaped.join("|")})`, "gi");
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    regex.test(part) ? (
      <mark
        key={idx}
        className="rounded bg-[#ffe4d1] px-1 py-0.5 font-semibold text-[#9a3412]"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function ReaderPanel({
  chapter,
  targetLanguage,
  onChangeTargetLanguage,
  onUpdateChapter,
  onAddChapter,
  onTelemetry,
  blurForRecall,
  onToggleBlur,
  onAddStarterCards,
}: ReaderPanelProps) {
  const [readerView, setReaderView] = useState<"guided" | "passage" | "pdf">("guided");
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [pdfPageIdx, setPdfPageIdx] = useState(0);
  const [selectedPdfFile, setSelectedPdfFile] = useState<File | null>(null);
  const [understoodIds, setUnderstoodIds] = useState<Record<string, boolean>>({});
  const [translationStyle, setTranslationStyle] = useState<TranslationStyle>("code-mixed");
  const [sideBySide, setSideBySide] = useState(true);
  const [translating, setTranslating] = useState(false);
  const [analyzingPack, setAnalyzingPack] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<string | null>(null);
  const [activeConceptId, setActiveConceptId] = useState<string | null>(null);
  const [showImporter, setShowImporter] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  // Import state
  const [importTitle, setImportTitle] = useState("");
  const [importSubject, setImportSubject] = useState("");
  const [importText, setImportText] = useState("");
  const [importLang, setImportLang] = useState<LanguageCode>("en-IN");
  const [startPage, setStartPage] = useState<number>(1);
  const [endPage, setEndPage] = useState<number>(2);
  const [ocrMode, setOcrMode] = useState<"auto" | "force-ocr">("auto");
  const [analyzeFrom, setAnalyzeFrom] = useState(1);
  const [analyzeTo, setAnalyzeTo] = useState(2);
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [parseStatus, setParseStatus] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let active = true;
    if (!chapter.hasPdf) {
      setPdfBlob(null);
      if (readerView === "pdf") setReaderView("guided");
      return;
    }
    setPdfPageIdx((chapter.lastReadSpread ?? 0) * 2);
    void loadPdfFileFromIdb(chapter.id).then((blob) => {
      if (!active) return;
      setPdfBlob(blob ?? null);
    });
    return () => {
      active = false;
    };
  }, [chapter.id, chapter.hasPdf, chapter.lastReadSpread, readerView]);

  const activeTranslatedText =
    chapter.translationLanguage === targetLanguage && chapter.translatedText
      ? chapter.translatedText
      : null;

  const activeConcept = useMemo(
    () => chapter.concepts.find((c) => c.id === activeConceptId) ?? null,
    [chapter.concepts, activeConceptId]
  );

  const originalParagraphs = useMemo(
    () =>
      chapter.originalText
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean),
    [chapter.originalText]
  );

  const translatedParagraphs = useMemo(
    () =>
      (activeTranslatedText ?? "")
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean),
    [activeTranslatedText]
  );

  const understoodCount = chapter.concepts.filter(
    (c) => understoodIds[`${chapter.id}:${c.id}`]
  ).length;
  const progressPct =
    chapter.concepts.length > 0
      ? Math.round((understoodCount / chapter.concepts.length) * 100)
      : 0;

  const handleTranslate = async (nextLang = targetLanguage, nextStyle = translationStyle) => {
    if (nextLang === chapter.sourceLanguage) return;
    if (
      chapter.translationLanguage === nextLang &&
      chapter.translationStyle === nextStyle &&
      chapter.translatedText
    ) {
      setReaderView("passage");
      return;
    }
    setTranslating(true);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: chapter.originalText,
          sourceLanguageCode: chapter.sourceLanguage,
          targetLanguageCode: nextLang,
          style: nextStyle,
        }),
      });
      const data = (await res.json()) as {
        translatedText?: string;
        telemetry?: TelemetryEntry;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Translation failed");
      if (data.telemetry) onTelemetry(data.telemetry);
      onUpdateChapter({
        ...chapter,
        translatedText: data.translatedText,
        translationLanguage: nextLang,
        translationStyle: nextStyle,
      });
      setReaderView("passage");
    } catch (err) {
      alert(err instanceof Error ? err.message : "Translation failed");
    } finally {
      setTranslating(false);
    }
  };

  const totalBookPages = chapter.pages?.length ?? 1;

  useEffect(() => {
    const spreadStart = (chapter.lastReadSpread ?? 0) * 2 + 1;
    setAnalyzeFrom(Math.min(totalBookPages, Math.max(1, spreadStart)));
    setAnalyzeTo(Math.min(totalBookPages, Math.max(1, spreadStart + 1)));
  }, [chapter.id, chapter.lastReadSpread, totalBookPages]);

  const handleBuildStudyPack = async () => {
    setAnalyzingPack(true);
    try {
      const hasMultiPages = Boolean(chapter.pages && chapter.pages.length > 1);
      const safeFrom = Math.max(1, Math.min(totalBookPages, analyzeFrom));
      const safeTo = Math.max(safeFrom, Math.min(totalBookPages, safeFrom + 9, analyzeTo));
      const selectedText = hasMultiPages
        ? chapter
            .pages!.slice(safeFrom - 1, safeTo)
            .map((p, i) => {
              const cleaned = p.replace(/\[Page \d+ contains no selectable text\]/gi, "").trim();
              return cleaned ? `[Page ${safeFrom + i}]\n${cleaned}` : "";
            })
            .filter(Boolean)
            .join("\n\n")
            .trim()
        : chapter.originalText;

      if (hasMultiPages && selectedText.length < 30) {
        alert(
          `Pages ${safeFrom}–${safeTo} have no selectable text (likely scanned images). Please re-import those 1–3 pages using Document AI OCR.`
        );
        setAnalyzingPack(false);
        return;
      }
      const packTitle = hasMultiPages
        ? `${chapter.title} (p.${safeFrom}${safeTo > safeFrom ? `–${safeTo}` : ""})`
        : chapter.title;

      const res = await fetch("/api/concepts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: packTitle,
          text: selectedText || chapter.originalText,
        }),
      });
      const data = (await res.json()) as {
        genre?: string;
        tldr?: string;
        concepts?: ConceptNode[];
        commonMisconception?: string;
        starterFlashcards?: GeneratedFlashcardDraft[];
        keyTakeaways?: KeyTakeaway[];
        telemetry?: TelemetryEntry;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Study pack generation failed");
      if (data.telemetry) onTelemetry(data.telemetry);

      const updated: Chapter = {
        ...chapter,
        originalText: selectedText || chapter.originalText,
        genre: data.genre || chapter.genre,
        tldr: data.tldr || chapter.tldr,
        concepts: data.concepts?.length ? data.concepts : chapter.concepts,
        commonMisconception: data.commonMisconception || chapter.commonMisconception,
        starterFlashcards: data.starterFlashcards?.length
          ? data.starterFlashcards
          : chapter.starterFlashcards,
        keyTakeaways: data.keyTakeaways?.length
          ? data.keyTakeaways
          : chapter.keyTakeaways,
      };
      onUpdateChapter(updated);
      if (onAddStarterCards && updated.starterFlashcards?.length) {
        onAddStarterCards(updated, updated.starterFlashcards);
      }
    } catch (err) {
      alert(err instanceof Error ? err.message : "Failed to build study pack");
    } finally {
      setAnalyzingPack(false);
    }
  };

  const handleSpeak = async (text: string, key: string, lang: LanguageCode) => {
    if (speakingIndex === key) {
      stopAllAudio();
      setSpeakingIndex(null);
      return;
    }
    setSpeakingIndex(key);
    try {
      await speakTextWithBulbul({
        text: text.slice(0, 1100),
        targetLanguageCode: lang,
        onTelemetry,
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : "TTS failed");
    } finally {
      setSpeakingIndex(null);
    }
  };

  const handleFileUpload = async (file: File) => {
    setImportError(null);
    setImporting(true);
    const isPdf = file.name.toLowerCase().endsWith(".pdf") || file.type === "application/pdf";
    setSelectedPdfFile(isPdf ? file : null);
    setParseStatus(
      `Inspecting ${file.name} (pages ${startPage}–${endPage}, ${
        ocrMode === "auto" ? "free local PDF first" : "Document AI OCR"
      })...`
    );
    try {
      const form = new FormData();
      form.append("file", file);
      form.append("language", importLang);
      form.append("startPage", String(startPage));
      form.append("endPage", String(endPage));
      form.append("ocrMode", ocrMode);
      const submitRes = await fetch("/api/parse", { method: "POST", body: form });
      const submitData = (await submitRes.json()) as {
        jobId?: string;
        status?: string;
        markdown?: string;
        totalPagesInFile?: number;
        pagesParsedRange?: string;
        telemetry?: TelemetryEntry;
        error?: string;
      };
      if (!submitRes.ok) throw new Error(submitData.error || "Document AI submit failed");
      if (submitData.telemetry) onTelemetry(submitData.telemetry);

      let finalMarkdown = submitData.markdown ?? "";

      if (submitData.jobId && submitData.status !== "completed") {
        let completed = false;
        for (let attempt = 1; attempt <= 72; attempt++) {
          await new Promise((r) => setTimeout(r, 2500));
          const pollRes = await fetch(
            `/api/parse?jobId=${encodeURIComponent(submitData.jobId)}`
          );
          const pollData = (await pollRes.json()) as {
            status?: string;
            pagesProcessed?: number;
            pagesTotal?: number;
            markdown?: string;
            telemetry?: TelemetryEntry;
            error?: string;
          };
          if (!pollRes.ok) {
            throw new Error(pollData.error || "Document AI status check failed");
          }

          const state = (pollData.status ?? "pending").toLowerCase();
          if (state === "completed" || state === "partially_completed") {
            if (pollData.telemetry) onTelemetry(pollData.telemetry);
            finalMarkdown = pollData.markdown ?? "";
            completed = true;
            break;
          }

          const progress =
            pollData.pagesTotal && pollData.pagesTotal > 0
              ? ` (${pollData.pagesProcessed ?? 0}/${pollData.pagesTotal} pages)`
              : "";
          setParseStatus(`Document AI: ${state}${progress}...`);
        }

        if (!completed) {
          throw new Error("Document AI took longer than 3 minutes. Try a smaller PDF excerpt.");
        }
      }

      setImportText(finalMarkdown);
      if (!importTitle) {
        setImportTitle(file.name.replace(/\.[^.]+$/, ""));
      }
      const rangeMsg = submitData.totalPagesInFile
        ? ` (pages ${submitData.pagesParsedRange ?? "1"} of ${submitData.totalPagesInFile})`
        : "";
      setParseStatus(
        `Extracted${rangeMsg}! ${
          submitData.telemetry?.estimatedCostInr === 0 ? "Cost: ₹0 (local)." : ""
        } Click Save & Build Study Pack.`
      );
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Failed to parse file");
      setParseStatus(null);
    } finally {
      setImporting(false);
    }
  };

  const handleSaveChapter = async () => {
    if (!importText.trim() || importText.trim().length < 30) {
      setImportError("Please paste or parse at least a short paragraph (30+ characters).");
      return;
    }
    setImportError(null);
    setImporting(true);
    setParseStatus("Generating TL;DR, Concepts, Flashcards & Key Takeaways with Sarvam 105B...");
    try {
      const res = await fetch("/api/concepts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: importTitle.trim() || undefined,
          text: importText.trim(),
        }),
      });
      const data = (await res.json()) as {
        title?: string;
        genre?: string;
        tldr?: string;
        concepts?: Chapter["concepts"];
        commonMisconception?: string;
        starterFlashcards?: GeneratedFlashcardDraft[];
        keyTakeaways?: KeyTakeaway[];
        telemetry?: TelemetryEntry;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Study pack generation failed");
      if (data.telemetry) onTelemetry(data.telemetry);

      const newId = `chap-${Date.now()}`;
      if (selectedPdfFile) {
        await savePdfFileToIdb(newId, selectedPdfFile);
      }
      const newChapter: Chapter = {
        id: newId,
        title: importTitle.trim() || data.title || "Uploaded Study Chapter",
        subject: importSubject.trim() || "Personal Library",
        genre: data.genre,
        tldr: data.tldr,
        sourceType: parseStatus?.includes("Document") ? "document-ai" : "paste",
        sourceLanguage: importLang,
        originalText: importText.trim(),
        hasPdf: Boolean(selectedPdfFile),
        pdfFileName: selectedPdfFile?.name,
        concepts: data.concepts ?? [],
        commonMisconception:
          data.commonMisconception ??
          "Confusing definitions with the underlying causal steps.",
        starterFlashcards: data.starterFlashcards,
        keyTakeaways: data.keyTakeaways,
        createdAt: Date.now(),
      };

      onAddChapter(newChapter);
      if (onAddStarterCards && newChapter.starterFlashcards?.length) {
        onAddStarterCards(newChapter, newChapter.starterFlashcards);
      }
      setShowImporter(false);
      setImportTitle("");
      setImportSubject("");
      setImportText("");
      setSelectedPdfFile(null);
      setParseStatus(null);
      setReaderView("guided");
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Failed to save chapter");
    } finally {
      setImporting(false);
    }
  };

  const readingText = activeTranslatedText || chapter.originalText;
  const readingLang = activeTranslatedText ? targetLanguage : chapter.sourceLanguage;

  return (
    <section className="flex flex-col overflow-hidden rounded-3xl border border-[#e4dcd0] bg-white shadow-[0_10px_35px_-15px_rgba(23,20,18,0.08)]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#efe8de] bg-gradient-to-r from-[#fffaf5] to-white px-5 py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e05a1f] to-[#f07d38] text-white shadow-sm">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#e05a1f]">
                1 · Digest & Analyze
              </span>
              <span className="rounded-full bg-[#f4efe7] px-2 py-0.5 text-[10px] font-medium text-[#6e6459]">
                {chapter.subject}
              </span>
            </div>
            <h2 className="font-serif text-lg font-bold leading-snug text-[#171412]">
              {chapter.title}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleBlur}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
              blurForRecall
                ? "border-[#e05a1f] bg-[#fff0e8] text-[#b84210] shadow-xs"
                : "border-[#e4dcd0] bg-white text-[#524a42] hover:bg-[#f7f4ee]"
            }`}
          >
            {blurForRecall ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {blurForRecall ? "Reveal" : "Hide"}
          </button>

          <button
            type="button"
            onClick={() => setShowImporter((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#171412] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:-translate-y-0.5 hover:bg-[#2d2723]"
          >
            {showImporter ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showImporter ? "Close" : "Upload PDF / Notes"}
          </button>
        </div>
      </div>

      {/* Drag & Drop Importer Drawer */}
      {showImporter && (
        <div className="animate-fade-up border-b border-[#efe8de] bg-[#fbf8f3] p-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragOver(false);
              const file = e.dataTransfer.files?.[0];
              if (file) void handleFileUpload(file);
            }}
            onClick={() => fileInputRef.current?.click()}
            className={`cursor-pointer rounded-2xl border-2 border-dashed p-5 text-center transition ${
              dragOver
                ? "border-[#e05a1f] bg-[#fff2eb]"
                : "border-[#dcd2c5] bg-white hover:border-[#e05a1f]/70 hover:bg-[#fffaf6]"
            }`}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.webp,.txt,.md"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) void handleFileUpload(file);
              }}
            />
            <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-[#fff0e8] text-[#e05a1f]">
              <FileUp className="h-5 w-5" />
            </div>
            <p className="text-sm font-semibold text-[#171412]">
              Drop a PDF, textbook photo, or handwritten note here
            </p>
            <p className="mt-1 text-xs text-[#6e6459]">
              Digital PDFs extract <span className="font-semibold text-emerald-700">free (₹0)</span> locally · Scanned pages slice to your range (max 3 pages)
            </p>
          </div>

          <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              placeholder="Chapter title (e.g. Monetary Policy)"
              value={importTitle}
              onChange={(e) => setImportTitle(e.target.value)}
              className="rounded-xl border border-[#dfd7cb] bg-white px-3 py-2 text-xs outline-none focus:border-[#e05a1f]"
            />
            <input
              type="text"
              placeholder="Subject / Exam (e.g. UPSC Polity)"
              value={importSubject}
              onChange={(e) => setImportSubject(e.target.value)}
              className="rounded-xl border border-[#dfd7cb] bg-white px-3 py-2 text-xs outline-none focus:border-[#e05a1f]"
            />
            <select
              value={importLang}
              onChange={(e) => setImportLang(e.target.value as LanguageCode)}
              className="rounded-xl border border-[#dfd7cb] bg-white px-3 py-2 text-xs outline-none focus:border-[#e05a1f]"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  Source: {l.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2.5 rounded-xl border border-[#e5ddd1] bg-white px-3 py-2 text-xs">
            <span className="inline-flex items-center gap-1 font-semibold text-[#524a42]">
              <FileText className="h-3.5 w-3.5 text-[#e05a1f]" />
              Pages:
            </span>
            <input
              type="number"
              min={1}
              value={startPage}
              onChange={(e) => setStartPage(Math.max(1, Number(e.target.value) || 1))}
              className="w-14 rounded-lg border border-[#dfd7cb] px-2 py-1 text-center font-mono text-xs outline-none focus:border-[#e05a1f]"
            />
            <span className="text-[#8a7f73]">to</span>
            <input
              type="number"
              min={startPage}
              value={endPage}
              onChange={(e) => setEndPage(Math.max(startPage, Number(e.target.value) || startPage))}
              className="w-14 rounded-lg border border-[#dfd7cb] px-2 py-1 text-center font-mono text-xs outline-none focus:border-[#e05a1f]"
            />
            <select
              value={ocrMode}
              onChange={(e) => setOcrMode(e.target.value as "auto" | "force-ocr")}
              className="ml-auto rounded-lg border border-[#dfd7cb] bg-[#f7f4ee] px-2.5 py-1 text-xs outline-none focus:border-[#e05a1f]"
            >
              <option value="auto">Smart Mode (Free local PDF first · ₹0)</option>
              <option value="force-ocr">Force Document AI OCR (max 3p)</option>
            </select>
          </div>

          <textarea
            rows={4}
            placeholder="Or paste any chapter text here—then click Save & Build Study Pack..."
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            className="mt-2.5 w-full rounded-xl border border-[#dfd7cb] bg-white p-3 text-xs leading-relaxed outline-none focus:border-[#e05a1f]"
          />

          {parseStatus && (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-[#b84210]">
              {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {parseStatus}
            </p>
          )}
          {importError && <p className="mt-2 text-xs font-semibold text-red-600">{importError}</p>}

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              disabled={importing}
              onClick={() => void handleSaveChapter()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#e05a1f] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#c84d17] disabled:opacity-60"
            >
              {importing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              Save & Build Study Pack (Cards + Takeaways)
            </button>
          </div>
        </div>
      )}

      {/* Mode Switch + Bhasha-Bridge Controls */}
      <div className="space-y-2.5 border-b border-[#efe8de] bg-[#faf7f2] px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Guided Breakdown vs Full Passage Switch */}
          <div className="inline-flex rounded-xl bg-white p-0.5 ring-1 ring-[#e4dcd0]">
            <button
              type="button"
              onClick={() => setReaderView("guided")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                readerView === "guided"
                  ? "bg-[#171412] text-white"
                  : "text-[#665e56] hover:text-[#171412]"
              }`}
            >
              <LayoutList className="h-3.5 w-3.5" />
              Guided Breakdown
            </button>
            <button
              type="button"
              onClick={() => setReaderView("passage")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                readerView === "passage"
                  ? "bg-[#171412] text-white"
                  : "text-[#665e56] hover:text-[#171412]"
              }`}
            >
              <BookOpen className="h-3.5 w-3.5" />
              Full Passage
            </button>
            {pdfBlob && (
              <button
                type="button"
                onClick={() => setReaderView("pdf")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                  readerView === "pdf"
                    ? "bg-[#171412] text-white"
                    : "text-[#665e56] hover:text-[#171412]"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                3D Original PDF
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {totalBookPages > 1 && (
              <div className="inline-flex items-center gap-1 rounded-xl border border-[#dfd7cb] bg-white px-2 py-1 text-[11px]">
                <span className="font-semibold text-[#665e56]">p.</span>
                <input
                  type="number"
                  min={1}
                  max={totalBookPages}
                  value={analyzeFrom}
                  onChange={(e) => {
                    const f = Math.max(1, Math.min(totalBookPages, Number(e.target.value) || 1));
                    setAnalyzeFrom(f);
                    if (analyzeTo < f) setAnalyzeTo(f);
                    if (analyzeTo - f + 1 > 10) setAnalyzeTo(Math.min(totalBookPages, f + 9));
                  }}
                  className="w-10 text-center font-mono font-bold text-[#171412] outline-none"
                />
                <span className="text-[#8a7f73]">–</span>
                <input
                  type="number"
                  min={analyzeFrom}
                  max={Math.min(totalBookPages, analyzeFrom + 9)}
                  value={analyzeTo}
                  onChange={(e) => {
                    const t = Number(e.target.value) || analyzeFrom;
                    setAnalyzeTo(Math.max(analyzeFrom, Math.min(totalBookPages, analyzeFrom + 9, t)));
                  }}
                  className="w-10 text-center font-mono font-bold text-[#171412] outline-none"
                />
                <span className="text-[#8a7f73]">/{totalBookPages}</span>
              </div>
            )}

            <button
              type="button"
              disabled={analyzingPack}
              onClick={() => void handleBuildStudyPack()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#e05a1f]/30 bg-[#fff0e8] px-3 py-1 text-xs font-bold text-[#c84d17] transition hover:bg-[#fde2d4] disabled:opacity-50"
            >
              {analyzingPack ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              {analyzingPack ? "Analyzing..." : "Analyze Pages & Build Cards"}
            </button>

            <button
              type="button"
              onClick={() => void handleSpeak(readingText, "all", readingLang)}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 text-xs font-semibold transition ${
                speakingIndex === "all"
                  ? "border-red-300 bg-red-50 text-red-700"
                  : "border-[#dfd7cb] bg-white text-[#171412] hover:border-[#e05a1f]"
              }`}
            >
              {speakingIndex === "all" ? (
                <>
                  <Square className="h-3 w-3 fill-current" /> Stop
                </>
              ) : (
                <>
                  <Volume2 className="h-3.5 w-3.5 text-[#e05a1f]" /> Listen
                </>
              )}
            </button>
          </div>
        </div>

        {/* Language Pills + Translate */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 inline-flex items-center gap-1 text-[11px] font-bold text-[#665e56]">
              <Languages className="h-3.5 w-3.5 text-[#e05a1f]" />
            </span>
            {QUICK_LANGUAGES.map((code) => {
              const lang = SUPPORTED_LANGUAGES.find((l) => l.code === code)!;
              const selected = targetLanguage === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeTargetLanguage(code)}
                  className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold transition ${
                    selected
                      ? "bg-[#e05a1f] text-white shadow-xs"
                      : "bg-white text-[#524a42] ring-1 ring-[#e4dcd0] hover:ring-[#e05a1f]"
                  }`}
                >
                  {lang.nativeName}
                </button>
              );
            })}
            <select
              value={targetLanguage}
              onChange={(e) => onChangeTargetLanguage(e.target.value as LanguageCode)}
              className="rounded-full border border-[#e4dcd0] bg-white px-2 py-0.5 text-[11px] text-[#524a42] outline-none"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <select
              value={translationStyle}
              onChange={(e) => setTranslationStyle(e.target.value as TranslationStyle)}
              className="rounded-xl border border-[#e4dcd0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#524a42] outline-none"
            >
              <option value="code-mixed">Dost (Code-Mixed)</option>
              <option value="modern-colloquial">Colloquial</option>
              <option value="formal">Formal</option>
            </select>

            {activeTranslatedText && readerView === "passage" && (
              <button
                type="button"
                onClick={() => setSideBySide((s) => !s)}
                className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 text-[11px] font-semibold ${
                  sideBySide ? "bg-[#171412] text-white" : "bg-white text-[#524a42]"
                }`}
              >
                <Columns2 className="h-3 w-3" /> Split
              </button>
            )}

            <button
              type="button"
              disabled={translating || targetLanguage === chapter.sourceLanguage}
              onClick={() => void handleTranslate()}
              className="inline-flex items-center gap-1 rounded-xl bg-[#171412] px-3 py-1 text-[11px] font-bold text-white transition hover:bg-[#2d2723] disabled:opacity-40"
            >
              {translating && <Loader2 className="h-3 w-3 animate-spin" />}
              Translate
            </button>
          </div>
        </div>
      </div>

      {/* Body */}
      <div className="relative flex-1 p-5">
        <div
          className={`transition duration-300 ${
            blurForRecall ? "pointer-events-none select-none blur-md opacity-35" : ""
          }`}
        >
          {readerView === "pdf" && pdfBlob ? (
            <PdfBookSpread
              compact
              pdfBlob={pdfBlob}
              bookTitle={chapter.pdfFileName ?? chapter.title}
              subject={chapter.subject}
              spreadIndex={pdfPageIdx}
              onSpreadChange={setPdfPageIdx}
            />
          ) : readerView === "guided" ? (
            <div className="max-h-[540px] space-y-4 overflow-y-auto pr-1">
              {/* TL;DR Big Picture */}
              <div className="rounded-2xl border border-[#f3d4c4] bg-gradient-to-br from-[#fff7f2] to-white p-4">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#e05a1f]">
                    Big Picture TL;DR
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleSpeak(
                        chapter.tldr || chapter.originalText.slice(0, 260),
                        "tldr",
                        chapter.sourceLanguage
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-[#524a42] ring-1 ring-[#e4dcd0] hover:text-[#e05a1f]"
                  >
                    <Volume2 className="h-3 w-3 text-[#e05a1f]" />
                    {speakingIndex === "tldr" ? "Stop" : "Hear TL;DR"}
                  </button>
                </div>
                <p className="font-serif text-[15px] font-semibold leading-relaxed text-[#171412]">
                  {chapter.tldr ||
                    "Click 'Re-Analyze & Build Cards' above to summarize this chapter into bite-sized idea cards."}
                </p>

                {/* Guided Progress Bar */}
                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#665e56]">
                    <span>Reading Progress</span>
                    <span className="font-mono text-[#e05a1f]">
                      {understoodCount}/{chapter.concepts.length} concepts understood ({progressPct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#efe5d8]">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#e05a1f] to-emerald-500 transition-all duration-500"
                      style={{ width: `${progressPct}%` }}
                    />
                  </div>
                </div>
              </div>

              {/* Bite-Sized Concept Breakdown Cards */}
              <div className="space-y-3">
                {chapter.concepts.map((c, idx) => {
                  const key = `${chapter.id}:${c.id}`;
                  const checked = Boolean(understoodIds[key]);
                  return (
                    <div
                      key={c.id}
                      className={`rounded-2xl border p-4 transition ${
                        checked
                          ? "border-emerald-300 bg-emerald-50/40"
                          : "border-[#e6dfd5] bg-[#fcfaf7] hover:border-[#d4c7b8] hover:bg-white"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#171412] font-mono text-[11px] font-bold text-white">
                            0{idx + 1}
                          </span>
                          <h3 className="font-serif text-base font-bold text-[#171412]">
                            {c.title}
                          </h3>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void handleSpeak(
                                `${c.title}. ${c.summary}. ${c.analogy ?? ""}`,
                                `concept-${c.id}`,
                                chapter.sourceLanguage
                              )
                            }
                            className="rounded-lg bg-white p-1.5 text-[#5c534a] ring-1 ring-[#e4dcd0] hover:text-[#e05a1f]"
                            title="Listen to concept"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setUnderstoodIds((prev) => ({ ...prev, [key]: !prev[key] }))
                            }
                            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                              checked
                                ? "bg-emerald-600 text-white"
                                : "bg-white text-[#524a42] ring-1 ring-[#e4dcd0] hover:ring-emerald-500"
                            }`}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {checked ? "Got it" : "Mark clear"}
                          </button>
                        </div>
                      </div>

                      <p className="mt-2 text-sm leading-relaxed text-[#2b2622]">{c.summary}</p>

                      {c.analogy && (
                        <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-white px-3 py-2 text-xs text-[#524a42] ring-1 ring-[#ece4d8]">
                          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                          <span>
                            <strong className="text-[#171412]">Analogy:</strong> {c.analogy}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Common Exam Trap */}
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                <div>
                  <span className="font-bold uppercase tracking-wider text-amber-900">
                    Watch Out · Common Misconception:
                  </span>
                  <p className="mt-0.5 leading-relaxed">{chapter.commonMisconception}</p>
                </div>
              </div>
            </div>
          ) : activeTranslatedText && sideBySide ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="max-h-[500px] space-y-2.5 overflow-y-auto pr-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8a7f73]">
                  Original ({chapter.sourceLanguage})
                </p>
                {originalParagraphs.map((para, idx) => (
                  <div
                    key={idx}
                    className="group rounded-2xl border border-[#efe8de] bg-[#fcfaf7] p-3.5"
                  >
                    <p className="font-serif text-[15px] leading-7 text-[#26211d]">
                      {renderHighlightedParagraph(para, activeConcept)}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleSpeak(para, `orig-${idx}`, chapter.sourceLanguage)}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-[#6e6459] ring-1 ring-[#e4dcd0] hover:text-[#e05a1f]"
                    >
                      <Volume2 className="h-3 w-3 text-[#e05a1f]" />
                      {speakingIndex === `orig-${idx}` ? "Stop" : "Hear"}
                    </button>
                  </div>
                ))}
              </div>

              <div className="max-h-[500px] space-y-2.5 overflow-y-auto pr-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#e05a1f]">
                  {targetLanguage} · {chapter.translationStyle}
                </p>
                {translatedParagraphs.map((para, idx) => (
                  <div
                    key={idx}
                    className="group rounded-2xl border border-[#f5d5c6] bg-[#fffaf7] p-3.5"
                  >
                    <p className="text-[15px] leading-7 text-[#171412]">{para}</p>
                    <button
                      type="button"
                      onClick={() => void handleSpeak(para, `tr-${idx}`, targetLanguage)}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-[#6e6459] ring-1 ring-[#f3d4c4] hover:text-[#e05a1f]"
                    >
                      <Volume2 className="h-3 w-3 text-[#e05a1f]" />
                      {speakingIndex === `tr-${idx}` ? "Stop" : "Hear Bhasha"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-h-[500px] space-y-3 overflow-y-auto pr-1.5">
              {(activeTranslatedText ? translatedParagraphs : originalParagraphs).map(
                (para, idx) => {
                  const key = `p-${idx}`;
                  const isReading = speakingIndex === key;
                  return (
                    <div
                      key={idx}
                      className={`rounded-2xl border p-4 transition ${
                        isReading
                          ? "border-[#e05a1f] bg-[#fff7f2]"
                          : "border-[#efe8de] bg-[#fcfaf7] hover:bg-white"
                      }`}
                    >
                      <p className="font-serif text-[15px] leading-7 text-[#1f1b18]">
                        {activeTranslatedText
                          ? para
                          : renderHighlightedParagraph(para, activeConcept)}
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleSpeak(para, key, readingLang)}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5c534a] ring-1 ring-[#e4dcd0] hover:text-[#e05a1f]"
                      >
                        <Volume2 className="h-3 w-3 text-[#e05a1f]" />
                        {isReading ? "Stop" : "Listen Paragraph"}
                      </button>
                    </div>
                  );
                }
              )}
            </div>
          )}

          {/* Concept Filter Chips (shown in passage view) */}
          {readerView === "passage" && (
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-[#efe8de] bg-[#faf7f2] p-3">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#7c7166]">
                Highlight:
              </span>
              {chapter.concepts.map((c) => {
                const isSelected = activeConceptId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveConceptId(isSelected ? null : c.id)}
                    className={`rounded-xl px-2.5 py-1 text-xs font-semibold transition ${
                      isSelected
                        ? "bg-[#e05a1f] text-white"
                        : "bg-white text-[#171412] ring-1 ring-[#e4dcd0] hover:ring-[#e05a1f]"
                    }`}
                  >
                    {c.title}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {blurForRecall && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="animate-fade-up rounded-3xl border border-[#e4dcd0] bg-white/95 px-6 py-5 text-center shadow-lg backdrop-blur-sm">
              <p className="font-serif text-lg font-bold text-[#171412]">
                Memory Mode Active
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#665e56]">
                Passage hidden while you explain from memory. Click &ldquo;Reveal&rdquo; anytime.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
