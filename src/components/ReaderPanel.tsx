"use client";

import { useRef, useState } from "react";
import {
  BookOpen,
  Columns2,
  Eye,
  EyeOff,
  FileUp,
  Languages,
  Loader2,
  Plus,
  Sparkles,
  Volume2,
  Square,
  X,
} from "lucide-react";
import { speakTextWithBulbul, stopAllAudio } from "@/lib/audio";
import {
  SUPPORTED_LANGUAGES,
  type Chapter,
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
  const [speaking, setSpeaking] = useState(false);
  const [showImporter, setShowImporter] = useState(false);

  // Import state
  const [importTitle, setImportTitle] = useState("");
  const [importSubject, setImportSubject] = useState("");
  const [importText, setImportText] = useState("");
  const [importLang, setImportLang] = useState<LanguageCode>("en-IN");
  const [startPage, setStartPage] = useState<number>(1);
  const [endPage, setEndPage] = useState<number>(5);
  const [ocrMode, setOcrMode] = useState<"auto" | "force-ocr">("auto");
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [parseStatus, setParseStatus] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeTranslatedText =
    chapter.translationLanguage === targetLanguage && chapter.translatedText
      ? chapter.translatedText
      : null;

  const handleTranslate = async () => {
    if (targetLanguage === chapter.sourceLanguage) return;
    setTranslating(true);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: chapter.originalText,
          sourceLanguageCode: chapter.sourceLanguage,
          targetLanguageCode: targetLanguage,
          style: translationStyle,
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
        translationLanguage: targetLanguage,
        translationStyle,
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : "Translation failed");
    } finally {
      setTranslating(false);
    }
  };

  const handleListen = async () => {
    if (speaking) {
      stopAllAudio();
      setSpeaking(false);
      return;
    }
    const textToRead = activeTranslatedText || chapter.originalText;
    const langToRead = activeTranslatedText ? targetLanguage : chapter.sourceLanguage;
    setSpeaking(true);
    try {
      await speakTextWithBulbul({
        text: textToRead.slice(0, 1100),
        targetLanguageCode: langToRead,
        onTelemetry,
      });
    } catch (err) {
      alert(err instanceof Error ? err.message : "TTS failed");
    } finally {
      setSpeaking(false);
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
        // Poll up to ~3 minutes (72 * 2.5s)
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

  return (
    <section className="flex flex-col rounded-2xl border border-[#e6dfd5] bg-white shadow-xs">
      {/* Panel Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eee7dd] px-5 py-3.5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#fff1ea] text-[#d95d24]">
            <BookOpen className="h-4 w-4" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8a7f73]">
              Step 1 · Read & Bhasha-Bridge
            </p>
            <h2 className="font-serif text-lg font-semibold leading-tight text-[#1a1715]">
              {chapter.title}
            </h2>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleBlur}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
              blurForRecall
                ? "border-[#d95d24] bg-[#fff1ea] text-[#b44413]"
                : "border-[#e6dfd5] bg-[#faf7f2] text-[#5c534a] hover:bg-[#f2ece3]"
            }`}
            title="Blur passage while speaking your recall so you rely purely on memory"
          >
            {blurForRecall ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
            {blurForRecall ? "Reveal Text" : "Exam Blur"}
          </button>

          <button
            type="button"
            onClick={() => setShowImporter((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#1a1715] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#312b27]"
          >
            {showImporter ? <X className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
            {showImporter ? "Close Import" : "Import PDF / Notes"}
          </button>
        </div>
      </div>

      {/* Importer Drawer */}
      {showImporter && (
        <div className="border-b border-[#eee7dd] bg-[#fcf9f4] p-5">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-semibold text-[#1a1715]">
                Import Book Page, Scanned Notes, or Text
              </h3>
              <p className="text-xs text-[#6e655c]">
                Digital PDFs extract <strong>free (₹0)</strong> locally. Scanned PDFs/photos slice to your page range (<strong>max 5 pages</strong>) for <strong>Document AI</strong>.
              </p>
            </div>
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
            <button
              type="button"
              disabled={importing}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#d95d24] bg-white px-3 py-1.5 text-xs font-semibold text-[#d95d24] transition hover:bg-[#fff1ea] disabled:opacity-60"
            >
              <FileUp className="h-3.5 w-3.5" />
              Upload PDF / Photo
            </button>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-3">
            <input
              type="text"
              placeholder="Chapter title (e.g. Monetary Policy)"
              value={importTitle}
              onChange={(e) => setImportTitle(e.target.value)}
              className="rounded-lg border border-[#dfd7cb] bg-white px-3 py-2 text-xs outline-none focus:border-[#d95d24]"
            />
            <input
              type="text"
              placeholder="Subject / Exam (e.g. Economics)"
              value={importSubject}
              onChange={(e) => setImportSubject(e.target.value)}
              className="rounded-lg border border-[#dfd7cb] bg-white px-3 py-2 text-xs outline-none focus:border-[#d95d24]"
            />
            <select
              value={importLang}
              onChange={(e) => setImportLang(e.target.value as LanguageCode)}
              className="rounded-lg border border-[#dfd7cb] bg-white px-3 py-2 text-xs outline-none focus:border-[#d95d24]"
            >
              {SUPPORTED_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  Source: {l.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-2.5 flex flex-wrap items-center gap-2.5 rounded-lg border border-[#e6dfd5] bg-white px-3 py-2 text-xs">
            <span className="font-medium text-[#5e554c]">PDF Page Range:</span>
            <label className="inline-flex items-center gap-1">
              <span className="text-[#7a7167]">From</span>
              <input
                type="number"
                min={1}
                value={startPage}
                onChange={(e) => setStartPage(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 rounded border border-[#dfd7cb] px-2 py-1 text-xs outline-none focus:border-[#d95d24]"
              />
            </label>
            <label className="inline-flex items-center gap-1">
              <span className="text-[#7a7167]">To</span>
              <input
                type="number"
                min={startPage}
                value={endPage}
                onChange={(e) => setEndPage(Math.max(startPage, Number(e.target.value) || startPage))}
                className="w-16 rounded border border-[#dfd7cb] px-2 py-1 text-xs outline-none focus:border-[#d95d24]"
              />
            </label>
            <select
              value={ocrMode}
              onChange={(e) => setOcrMode(e.target.value as "auto" | "force-ocr")}
              className="rounded border border-[#dfd7cb] bg-[#faf7f2] px-2 py-1 text-xs outline-none focus:border-[#d95d24]"
            >
              <option value="auto">Smart Mode (Free local PDF first · ₹0)</option>
              <option value="force-ocr">Force Document AI OCR (max 5p · ~₹0.49/p)</option>
            </select>
          </div>

          <textarea
            rows={5}
            placeholder="Paste a chapter excerpt here—or upload a scanned PDF / handwritten notes photo above..."
            value={importText}
            onChange={(e) => setImportText(e.target.value)}
            className="mt-2.5 w-full rounded-lg border border-[#dfd7cb] bg-white p-3 text-xs leading-relaxed outline-none focus:border-[#d95d24]"
          />

          {parseStatus && (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-[#9c451c]">
              {importing && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              {parseStatus}
            </p>
          )}
          {importError && <p className="mt-2 text-xs font-medium text-red-600">{importError}</p>}

          <div className="mt-3 flex justify-end">
            <button
              type="button"
              disabled={importing}
              onClick={() => void handleSaveChapter()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#d95d24] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#bf4e1a] disabled:opacity-60"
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

      {/* Bhasha-Bridge Translation & Audio Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#eee7dd] bg-[#faf7f2] px-5 py-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#5e554c]">
            <Languages className="h-3.5 w-3.5 text-[#d95d24]" />
            <span>Read in:</span>
          </div>
          <select
            value={targetLanguage}
            onChange={(e) => onChangeTargetLanguage(e.target.value as LanguageCode)}
            className="rounded-lg border border-[#dfd7cb] bg-white px-2.5 py-1 text-xs font-medium text-[#1a1715] outline-none focus:border-[#d95d24]"
          >
            {SUPPORTED_LANGUAGES.map((lang) => (
              <option key={lang.code} value={lang.code}>
                {lang.name} ({lang.nativeName})
              </option>
            ))}
          </select>

          <select
            value={translationStyle}
            onChange={(e) => setTranslationStyle(e.target.value as TranslationStyle)}
            className="rounded-lg border border-[#dfd7cb] bg-white px-2.5 py-1 text-xs text-[#4a423b] outline-none focus:border-[#d95d24]"
            title="Choose Mayura conversational/code-mixed or Sarvam Translate formal"
          >
            <option value="code-mixed">Dost Mode (Mayura Code-Mixed)</option>
            <option value="modern-colloquial">Colloquial (Mayura)</option>
            <option value="formal">Formal Textbook (Sarvam Translate)</option>
          </select>

          <button
            type="button"
            disabled={translating || targetLanguage === chapter.sourceLanguage}
            onClick={() => void handleTranslate()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#d95d24]/30 bg-[#fff1ea] px-3 py-1 text-xs font-semibold text-[#b84614] transition hover:bg-[#fde2d4] disabled:cursor-not-allowed disabled:opacity-50"
          >
            {translating && <Loader2 className="h-3 w-3 animate-spin" />}
            Translate
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activeTranslatedText && (
            <button
              type="button"
              onClick={() => setSideBySide((s) => !s)}
              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-medium transition ${
                sideBySide
                  ? "border-[#1a1715] bg-[#1a1715] text-white"
                  : "border-[#dfd7cb] bg-white text-[#4a423b]"
              }`}
            >
              <Columns2 className="h-3.5 w-3.5" />
              Split
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleListen()}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1 text-xs font-semibold transition ${
              speaking
                ? "border-red-300 bg-red-50 text-red-700"
                : "border-[#dfd7cb] bg-white text-[#1a1715] hover:border-[#d95d24]"
            }`}
          >
            {speaking ? <Square className="h-3 w-3 fill-current" /> : <Volume2 className="h-3.5 w-3.5 text-[#d95d24]" />}
            {speaking ? "Stop Audio" : "Listen (Bulbul v4)"}
          </button>
        </div>
      </div>

      {/* Chapter Reading Body */}
      <div className="relative flex-1 p-5">
        <div
          className={`transition duration-300 ${
            blurForRecall ? "select-none blur-md opacity-40" : ""
          }`}
        >
          {activeTranslatedText && sideBySide ? (
            <div className="grid gap-4 md:grid-cols-2">
              <div className="rounded-xl border border-[#eee7dd] bg-[#fcfaf7] p-4">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#8a7f73]">
                  Original ({chapter.sourceLanguage})
                </p>
                <div className="max-h-[380px] space-y-3 overflow-y-auto pr-1 font-serif text-[15px] leading-7 text-[#2b2622] whitespace-pre-line">
                  {chapter.originalText}
                </div>
              </div>
              <div className="rounded-xl border border-[#f5d5c6] bg-[#fffaf7] p-4">
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#d95d24]">
                  Translated ({targetLanguage} · {chapter.translationStyle})
                </p>
                <div className="max-h-[380px] space-y-3 overflow-y-auto pr-1 text-[15px] leading-7 text-[#1a1715] whitespace-pre-line">
                  {activeTranslatedText}
                </div>
              </div>
            </div>
          ) : (
            <div className="max-h-[400px] overflow-y-auto pr-2 font-serif text-[16px] leading-7 text-[#231f1c] whitespace-pre-line">
              {activeTranslatedText || chapter.originalText}
            </div>
          )}

          {/* Extracted Concept Targets */}
          <div className="mt-5 rounded-xl border border-[#eee7dd] bg-[#faf7f2] p-3.5">
            <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[#7c7166]">
              Target Concepts Tracked by Sarvam Prism ({chapter.concepts.length})
            </p>
            <div className="flex flex-wrap gap-2">
              {chapter.concepts.map((c) => (
                <div
                  key={c.id}
                  className="rounded-lg border border-[#e6dfd5] bg-white px-2.5 py-1.5 text-xs"
                  title={c.summary}
                >
                  <span className="font-semibold text-[#1a1715]">{c.title}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {blurForRecall && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
            <div className="rounded-2xl border border-[#e6dfd5] bg-white/95 px-5 py-4 text-center shadow-sm">
              <p className="font-serif text-base font-semibold text-[#1a1715]">
                Exam Blur Active — Speak From Memory
              </p>
              <p className="mt-1 text-xs text-[#6b6259]">
                Explain the chapter in your own words on the right. Click &ldquo;Reveal Text&rdquo; anytime to check.
              </p>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
