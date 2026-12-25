"use client";

import { useMemo, useRef, useState } from "react";
import {
  BookOpen,
  Columns2,
  Eye,
  EyeOff,
  FileText,
  FileUp,
  Languages,
  Loader2,
  Plus,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { speakTextWithBulbul, stopAllAudio } from "@/lib/audio";
import {
  SUPPORTED_LANGUAGES,
  type Chapter,
  type ConceptNode,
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
}: ReaderPanelProps) {
  const [translationStyle, setTranslationStyle] = useState<TranslationStyle>("code-mixed");
  const [sideBySide, setSideBySide] = useState(true);
  const [translating, setTranslating] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<number | "all" | null>(null);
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
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [parseStatus, setParseStatus] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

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

  const handleTranslate = async (nextLang = targetLanguage, nextStyle = translationStyle) => {
    if (nextLang === chapter.sourceLanguage) return;
    if (
      chapter.translationLanguage === nextLang &&
      chapter.translationStyle === nextStyle &&
      chapter.translatedText
    ) {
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
    } catch (err) {
      alert(err instanceof Error ? err.message : "Translation failed");
    } finally {
      setTranslating(false);
    }
  };

  const handleSpeak = async (text: string, idx: number | "all", lang: LanguageCode) => {
    if (speakingIndex === idx) {
      stopAllAudio();
      setSpeakingIndex(null);
      return;
    }
    setSpeakingIndex(idx);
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
        } Click Save & Extract Concepts.`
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
    setParseStatus("Extracting testable concepts with Sarvam 105B...");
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
        concepts?: Chapter["concepts"];
        commonMisconception?: string;
        telemetry?: TelemetryEntry;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || "Concept extraction failed");
      if (data.telemetry) onTelemetry(data.telemetry);

      const newChapter: Chapter = {
        id: `chap-${Date.now()}`,
        title: importTitle.trim() || data.title || "Uploaded Study Chapter",
        subject: importSubject.trim() || "Personal Library",
        sourceType: parseStatus?.includes("Document") ? "document-ai" : "paste",
        sourceLanguage: importLang,
        originalText: importText.trim(),
        concepts: data.concepts ?? [],
        commonMisconception:
          data.commonMisconception ??
          "Confusing definitions with the underlying causal steps.",
        createdAt: Date.now(),
      };

      onAddChapter(newChapter);
      setShowImporter(false);
      setImportTitle("");
      setImportSubject("");
      setImportText("");
      setParseStatus(null);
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
                Step 1 · Read & Bridge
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
            title="Blur passage while speaking your recall so you rely purely on memory"
          >
            {blurForRecall ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {blurForRecall ? "Reveal Text" : "Exam Blur"}
          </button>

          <button
            type="button"
            onClick={() => setShowImporter((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#171412] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:-translate-y-0.5 hover:bg-[#2d2723]"
          >
            {showImporter ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showImporter ? "Close" : "Import PDF / Notes"}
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
              Drop a PDF, scanned book page, or handwritten note here
            </p>
            <p className="mt-1 text-xs text-[#6e6459]">
              Digital PDFs extract <span className="font-semibold text-emerald-700">free (₹0)</span> locally · Scanned pages slice to your range (max 3 pages) for Document AI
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
            placeholder="Or paste your book chapter / notes directly here..."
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
              Save & Extract Concepts
            </button>
          </div>
        </div>
      )}

      {/* Bhasha-Bridge Interactive Language Pills & Mode Bar */}
      <div className="space-y-2.5 border-b border-[#efe8de] bg-[#faf7f2] px-5 py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 inline-flex items-center gap-1 text-xs font-semibold text-[#5e554c]">
              <Languages className="h-3.5 w-3.5 text-[#e05a1f]" />
              Bhasha-Bridge:
            </span>
            {QUICK_LANGUAGES.map((code) => {
              const lang = SUPPORTED_LANGUAGES.find((l) => l.code === code)!;
              const selected = targetLanguage === code;
              return (
                <button
                  key={code}
                  type="button"
                  onClick={() => onChangeTargetLanguage(code)}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium transition ${
                    selected
                      ? "bg-[#171412] text-white shadow-xs"
                      : "bg-white text-[#524a42] ring-1 ring-[#e4dcd0] hover:ring-[#e05a1f]/60"
                  }`}
                >
                  {lang.nativeName}
                </button>
              );
            })}
            <select
              value={targetLanguage}
              onChange={(e) => onChangeTargetLanguage(e.target.value as LanguageCode)}
              className="rounded-full border border-[#e4dcd0] bg-white px-2.5 py-1 text-xs text-[#524a42] outline-none focus:border-[#e05a1f]"
              aria-label="More Indian languages"
            >
              {SUPPORTED_LANGUAGES.map((lang) => (
                <option key={lang.code} value={lang.code}>
                  {lang.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            {activeTranslatedText && (
              <button
                type="button"
                onClick={() => setSideBySide((s) => !s)}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 text-xs font-semibold transition ${
                  sideBySide
                    ? "border-[#171412] bg-[#171412] text-white"
                    : "border-[#dfd7cb] bg-white text-[#4a423b]"
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                Split
              </button>
            )}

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
                  <Volume2 className="h-3.5 w-3.5 text-[#e05a1f]" /> Listen All
                </>
              )}
            </button>
          </div>
        </div>

        {/* Translation Style Segmented Bar + Translate CTA */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white p-0.5 ring-1 ring-[#e4dcd0]">
            {(
              [
                { id: "code-mixed", label: "Dost (Code-Mixed)" },
                { id: "modern-colloquial", label: "Colloquial" },
                { id: "formal", label: "Formal" },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTranslationStyle(item.id)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                  translationStyle === item.id
                    ? "bg-[#fff0e8] text-[#c84d17]"
                    : "text-[#6e6459] hover:text-[#171412]"
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            disabled={translating || targetLanguage === chapter.sourceLanguage}
            onClick={() => void handleTranslate()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#e05a1f] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#c84d17] disabled:cursor-not-allowed disabled:opacity-45"
          >
            {translating ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Sparkles className="h-3.5 w-3.5" />
            )}
            {translating ? "Translating..." : "Translate Chapter"}
          </button>
        </div>
      </div>

      {/* Reading Body */}
      <div className="relative flex-1 p-5">
        <div
          className={`transition duration-300 ${
            blurForRecall ? "pointer-events-none select-none blur-md opacity-35" : ""
          }`}
        >
          {activeTranslatedText && sideBySide ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="max-h-[410px] space-y-2.5 overflow-y-auto pr-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8a7f73]">
                  Original ({chapter.sourceLanguage})
                </p>
                {originalParagraphs.map((para, idx) => (
                  <div
                    key={idx}
                    className="group relative rounded-2xl border border-[#efe8de] bg-[#fcfaf7] p-3.5 transition hover:border-[#dfd5c7]"
                  >
                    <p className="font-serif text-[15px] leading-7 text-[#26211d]">
                      {renderHighlightedParagraph(para, activeConcept)}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleSpeak(para, idx, chapter.sourceLanguage)}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-[#6e6459] opacity-75 ring-1 ring-[#e4dcd0] transition group-hover:opacity-100 hover:text-[#e05a1f]"
                    >
                      <Volume2 className="h-3 w-3 text-[#e05a1f]" />
                      {speakingIndex === idx ? "Stop" : "Hear paragraph"}
                    </button>
                  </div>
                ))}
              </div>

              <div className="max-h-[410px] space-y-2.5 overflow-y-auto pr-1">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#e05a1f]">
                  {targetLanguage} · {chapter.translationStyle}
                </p>
                {translatedParagraphs.map((para, idx) => (
                  <div
                    key={idx}
                    className="group rounded-2xl border border-[#f5d5c6] bg-[#fffaf7] p-3.5 transition hover:border-[#e05a1f]/50"
                  >
                    <p className="text-[15px] leading-7 text-[#171412]">{para}</p>
                    <button
                      type="button"
                      onClick={() => void handleSpeak(para, 100 + idx, targetLanguage)}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-[#6e6459] opacity-75 ring-1 ring-[#f3d4c4] transition group-hover:opacity-100 hover:text-[#e05a1f]"
                    >
                      <Volume2 className="h-3 w-3 text-[#e05a1f]" />
                      {speakingIndex === 100 + idx ? "Stop" : "Hear in Bhasha"}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-h-[410px] space-y-3 overflow-y-auto pr-1.5">
              {(activeTranslatedText ? translatedParagraphs : originalParagraphs).map(
                (para, idx) => {
                  const isReading = speakingIndex === idx;
                  return (
                    <div
                      key={idx}
                      className={`group rounded-2xl border p-4 transition ${
                        isReading
                          ? "border-[#e05a1f] bg-[#fff7f2] shadow-xs"
                          : "border-[#efe8de] bg-[#fcfaf7] hover:border-[#dfd5c7] hover:bg-white"
                      }`}
                    >
                      <p className="font-serif text-[16px] leading-7 text-[#1f1b18]">
                        {activeTranslatedText
                          ? para
                          : renderHighlightedParagraph(para, activeConcept)}
                      </p>
                      <div className="mt-2 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => void handleSpeak(para, idx, readingLang)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5c534a] ring-1 ring-[#e4dcd0] transition hover:text-[#e05a1f] hover:ring-[#e05a1f]"
                        >
                          {isReading ? (
                            <>
                              <span className="flex h-3 items-end gap-0.5">
                                <span className="eq-bar h-3 w-0.5 bg-[#e05a1f]" />
                                <span className="eq-bar h-2 w-0.5 bg-[#e05a1f] [animation-delay:150ms]" />
                                <span className="eq-bar h-3 w-0.5 bg-[#e05a1f] [animation-delay:300ms]" />
                              </span>
                              Stop Audio
                            </>
                          ) : (
                            <>
                              <Volume2 className="h-3 w-3 text-[#e05a1f]" />
                              Listen Paragraph
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          )}

          {/* Interactive Concept Highlighter Pills */}
          <div className="mt-4 rounded-2xl border border-[#efe8de] bg-[#faf7f2] p-3.5">
            <div className="mb-2 flex items-center justify-between">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#7c7166]">
                Click a Concept to Highlight Keywords ({chapter.concepts.length})
              </p>
              {activeConcept && (
                <button
                  type="button"
                  onClick={() => setActiveConceptId(null)}
                  className="text-[11px] font-semibold text-[#e05a1f] hover:underline"
                >
                  Clear highlight
                </button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {chapter.concepts.map((c) => {
                const isSelected = activeConceptId === c.id;
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setActiveConceptId(isSelected ? null : c.id)}
                    title={c.summary}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                      isSelected
                        ? "bg-[#e05a1f] text-white shadow-xs"
                        : "bg-white text-[#171412] ring-1 ring-[#e4dcd0] hover:ring-[#e05a1f]"
                    }`}
                  >
                    {c.title}
                  </button>
                );
              })}
            </div>
            {activeConcept && (
              <p className="mt-2.5 text-xs text-[#524a42]">
                <span className="font-semibold text-[#e05a1f]">Concept Summary:</span>{" "}
                {activeConcept.summary}
              </p>
            )}
          </div>
        </div>

        {blurForRecall && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="animate-fade-up rounded-3xl border border-[#e4dcd0] bg-white/95 px-6 py-5 text-center shadow-lg backdrop-blur-sm">
              <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-[#fff0e8] text-[#e05a1f]">
                <EyeOff className="h-5 w-5" />
              </div>
              <p className="font-serif text-lg font-bold text-[#171412]">
                Exam Blur Active — Speak From Memory
              </p>
              <p className="mt-1 max-w-xs text-xs text-[#665e56]">
                Explain the chapter in your own words on the right. Click &ldquo;Reveal Text&rdquo; anytime.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
