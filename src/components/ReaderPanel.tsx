"use client";

import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Columns2,
  Eye,
  EyeOff,
  FileText,
  Languages,
  LayoutList,
  Lightbulb,
  Loader2,
  Sparkles,
  Square,
  Volume2,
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
  onTelemetry,
  blurForRecall,
  onToggleBlur,
  onAddStarterCards,
}: ReaderPanelProps) {
  const [readerView, setReaderView] = useState<"guided" | "passage" | "pdf">("guided");
  const [pdfBlob, setPdfBlob] = useState<Blob | null>(null);
  const [pdfPageIdx, setPdfPageIdx] = useState(0);
  const [understoodIds, setUnderstoodIds] = useState<Record<string, boolean>>({});
  const [translationStyle, setTranslationStyle] = useState<TranslationStyle>("code-mixed");
  const [sideBySide, setSideBySide] = useState(true);
  const [translating, setTranslating] = useState(false);
  const [analyzingPack, setAnalyzingPack] = useState(false);
  const [speakingIndex, setSpeakingIndex] = useState<string | null>(null);
  const [activeConceptId, setActiveConceptId] = useState<string | null>(null);
  const [analyzeFrom, setAnalyzeFrom] = useState(1);
  const [analyzeTo, setAnalyzeTo] = useState(2);

  useEffect(() => {
    let active = true;
    if (!chapter.hasPdf) {
      setPdfBlob(null);
      if (readerView === "pdf") setReaderView("guided");
      return;
    }
    setPdfPageIdx((chapter.lastReadSpread ?? 0) * 2);
    void loadPdfFileFromIdb(chapter.id).then(async (cachedBlob) => {
      if (!active) return;
      let resolved = cachedBlob;
      if (!resolved && chapter.pdfUrl) {
        try {
          const res = await fetch(chapter.pdfUrl);
          if (res.ok) {
            resolved = await res.blob();
            void savePdfFileToIdb(chapter.id, resolved);
          }
        } catch {
          resolved = null;
        }
      }
      if (!active) return;
      setPdfBlob(resolved ?? null);
    });
    return () => {
      active = false;
    };
  }, [chapter.id, chapter.hasPdf, chapter.pdfUrl, chapter.lastReadSpread, readerView]);

  const activeTranslatedText =
    chapter.translationLanguage === targetLanguage && chapter.translatedText
      ? chapter.translatedText
      : null;

  const activeConcept = useMemo(
    () => chapter.concepts.find((c) => c.id === activeConceptId) ?? null,
    [chapter.concepts, activeConceptId]
  );

  const totalBookPages = chapter.pages?.length ?? chapter.pageCountHint ?? 1;

  const selectedOriginalSlice = useMemo(() => {
    if (chapter.pages && chapter.pages.length > 1 && chapter.originalText.length > 6000) {
      const safeFrom = Math.max(1, Math.min(totalBookPages, analyzeFrom));
      const safeTo = Math.max(safeFrom, Math.min(totalBookPages, safeFrom + 9, analyzeTo));
      return chapter.pages
        .slice(safeFrom - 1, safeTo)
        .map((p, i) => `[Page ${safeFrom + i}]\n${p}`)
        .join("\n\n")
        .trim();
    }
    return chapter.originalText;
  }, [chapter.pages, chapter.originalText, totalBookPages, analyzeFrom, analyzeTo]);

  const originalParagraphs = useMemo(
    () =>
      selectedOriginalSlice
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean),
    [selectedOriginalSlice]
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
    setTranslating(true);
    try {
      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: selectedOriginalSlice,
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
          `Pages ${safeFrom}–${safeTo} have no selectable text (likely scanned images). Please re-import those 1–3 pages using Document AI OCR from the home Bookshelf.`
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

  const readingText = activeTranslatedText || chapter.originalText;
  const readingLang = activeTranslatedText ? targetLanguage : chapter.sourceLanguage;

  return (
    <section className="flex flex-col overflow-hidden rounded-[28px] border border-[#e3e0f0] bg-white shadow-[0_16px_45px_-20px_rgba(17,18,38,0.14)] dark:border-[#2a2c4f] dark:bg-[#121428]">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#ece9f6] bg-gradient-to-r from-[#f8f7ff] via-white to-[#fff6f2] px-5 py-4 dark:border-[#242648] dark:from-[#161834] dark:via-[#121428] dark:to-[#1d1527]">
        <div className="flex items-center gap-3">
          <div className="animate-book-breath flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5b4bff] to-[#ff5a2f] text-white shadow-sm ring-1 ring-white/40">
            <BookOpen className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#e05a1f]">
                1 · Digest & Analyze
              </span>
              <span className="rounded-full bg-[#f4efe7] px-2 py-0.5 text-[10px] font-medium text-[#6e6459] dark:bg-[#23254a] dark:text-[#cbd0ed]">
                {chapter.subject}
              </span>
            </div>
            <h2 className="font-serif text-lg font-bold leading-snug text-[#171412] dark:text-white">
              {chapter.title}
            </h2>
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleBlur}
          className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
            blurForRecall
              ? "border-[#e05a1f] bg-[#fff0e8] text-[#b84210] shadow-xs dark:bg-[#2d1a1f] dark:text-[#ff9c70]"
              : "border-[#e4dcd0] bg-white text-[#524a42] hover:bg-[#f7f4ee] dark:border-[#2e3159] dark:bg-[#191b38] dark:text-[#cbd0ed] dark:hover:bg-[#23264d]"
          }`}
        >
          {blurForRecall ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
          {blurForRecall ? "Reveal" : "Hide"}
        </button>
      </div>

      {/* Mode Switch + Bhasha-Bridge Controls */}
      <div className="space-y-2.5 border-b border-[#efe8de] bg-[#faf7f2] px-5 py-3 dark:border-[#242648] dark:bg-[#0e1022]">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex rounded-xl bg-white p-0.5 ring-1 ring-[#e4dcd0] dark:bg-[#161834] dark:ring-[#2e3159]">
            <button
              type="button"
              onClick={() => setReaderView("guided")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-bold transition ${
                readerView === "guided"
                  ? "bg-[#171412] text-white dark:bg-[#5b4bff]"
                  : "text-[#665e56] hover:text-[#171412] dark:text-[#9fa2c4] dark:hover:text-white"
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
                  ? "bg-[#171412] text-white dark:bg-[#5b4bff]"
                  : "text-[#665e56] hover:text-[#171412] dark:text-[#9fa2c4] dark:hover:text-white"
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
                    ? "bg-[#171412] text-white dark:bg-[#5b4bff]"
                    : "text-[#665e56] hover:text-[#171412] dark:text-[#9fa2c4] dark:hover:text-white"
                }`}
              >
                <FileText className="h-3.5 w-3.5" />
                3D Original PDF
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {totalBookPages > 1 && (
              <div className="inline-flex items-center gap-1 rounded-xl border border-[#dfd7cb] bg-white px-2 py-1 text-[11px] dark:border-[#2e3159] dark:bg-[#141630]">
                <span className="font-semibold text-[#665e56] dark:text-[#9fa2c4]">p.</span>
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
                  className="w-10 bg-transparent text-center font-mono font-bold text-[#171412] outline-none dark:text-white"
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
                  className="w-10 bg-transparent text-center font-mono font-bold text-[#171412] outline-none dark:text-white"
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
                      : "bg-white text-[#524a42] ring-1 ring-[#e4dcd0] hover:ring-[#e05a1f] dark:bg-[#191b38] dark:text-[#cbd0ed] dark:ring-[#2e3159]"
                  }`}
                >
                  {lang.nativeName}
                </button>
              );
            })}
            <select
              value={targetLanguage}
              onChange={(e) => onChangeTargetLanguage(e.target.value as LanguageCode)}
              className="rounded-full border border-[#e4dcd0] bg-white px-2 py-0.5 text-[11px] text-[#524a42] outline-none dark:border-[#2e3159] dark:bg-[#141630] dark:text-white"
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
              className="rounded-xl border border-[#e4dcd0] bg-white px-2.5 py-1 text-[11px] font-medium text-[#524a42] outline-none dark:border-[#2e3159] dark:bg-[#141630] dark:text-white"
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
                  sideBySide
                    ? "bg-[#171412] text-white dark:border-[#5b4bff] dark:bg-[#5b4bff]"
                    : "bg-white text-[#524a42] dark:border-[#2e3159] dark:bg-[#141630] dark:text-[#cbd0ed]"
                }`}
              >
                <Columns2 className="h-3 w-3" /> Split
              </button>
            )}

            <button
              type="button"
              disabled={translating || targetLanguage === chapter.sourceLanguage}
              onClick={() => void handleTranslate()}
              className="inline-flex items-center gap-1 rounded-xl bg-[#171412] px-3 py-1 text-[11px] font-bold text-white transition hover:bg-[#2d2723] disabled:opacity-40 dark:bg-[#5b4bff] dark:hover:bg-[#4e3ef5]"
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
              {/* Chapter Summary Card */}
              <div className="rounded-2xl border border-[#f3d4c4] bg-gradient-to-br from-[#fff7f2] to-white p-4 dark:border-[#3d2934] dark:from-[#231724] dark:to-[#15172e]">
                <div className="mb-1.5 flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#e05a1f]">
                    Chapter Summary
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void handleSpeak(
                        chapter.tldr || chapter.originalText.slice(0, 260),
                        "summary",
                        chapter.sourceLanguage
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-semibold text-[#524a42] ring-1 ring-[#e4dcd0] hover:text-[#e05a1f] dark:bg-[#1a1c38] dark:text-[#cbd0ed] dark:ring-[#2e3159]"
                  >
                    <Volume2 className="h-3 w-3 text-[#e05a1f]" />
                    {speakingIndex === "summary" ? "Stop" : "Hear Summary"}
                  </button>
                </div>
                <p className="font-serif text-[15px] font-semibold leading-relaxed text-[#171412] dark:text-white">
                  {chapter.tldr ||
                    "Select a page range above and click 'Analyze Pages & Build Cards' to generate a clear chapter summary and concept breakdown."}
                </p>

                {/* Guided Progress Bar */}
                <div className="mt-3">
                  <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-[#665e56] dark:text-[#9fa2c4]">
                    <span>Reading Progress</span>
                    <span className="font-mono text-[#e05a1f]">
                      {understoodCount}/{chapter.concepts.length} concepts understood ({progressPct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-[#efe5d8] dark:bg-[#26294a]">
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
                      style={{ animationDelay: `${Math.min(idx, 5) * 60}ms` }}
                      className={`animate-card-deal rounded-2xl border p-4 transition-all duration-200 ${
                        checked
                          ? "border-emerald-300 bg-emerald-50/45 shadow-2xs dark:border-emerald-700/60 dark:bg-emerald-950/35"
                          : "border-[#e4d9c8] bg-[#fcf9f3] hover:-translate-y-0.5 hover:border-[#d3c2ac] hover:bg-white hover:shadow-xs dark:border-[#2a2c4f] dark:bg-[#171934] dark:hover:border-[#5b4bff] dark:hover:bg-[#1c1e3e]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#171412] font-mono text-[11px] font-bold text-white dark:bg-[#5b4bff]">
                            0{idx + 1}
                          </span>
                          <h3 className="font-serif text-base font-bold text-[#171412] dark:text-white">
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
                            className="rounded-lg bg-white p-1.5 text-[#5c534a] ring-1 ring-[#e4dcd0] hover:text-[#e05a1f] dark:bg-[#121428] dark:text-[#cbd0ed] dark:ring-[#2e3159]"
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
                                : "bg-white text-[#524a42] ring-1 ring-[#e4dcd0] hover:ring-emerald-500 dark:bg-[#121428] dark:text-[#cbd0ed] dark:ring-[#2e3159]"
                            }`}
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            {checked ? "Got it" : "Mark clear"}
                          </button>
                        </div>
                      </div>

                      <p className="mt-2 text-sm leading-relaxed text-[#2b2622] dark:text-[#d5d7ee]">{c.summary}</p>

                      {c.analogy && (
                        <div className="mt-2.5 flex items-start gap-2 rounded-xl bg-white px-3 py-2 text-xs text-[#524a42] ring-1 ring-[#ece4d8] dark:bg-[#121428] dark:text-[#b4b7d6] dark:ring-[#2a2c4f]">
                          <Lightbulb className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-500" />
                          <span>
                            <strong className="text-[#171412] dark:text-white">Analogy:</strong> {c.analogy}
                          </span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Common Exam Trap */}
              <div className="flex items-start gap-2.5 rounded-2xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-950 dark:border-amber-700/50 dark:bg-amber-950/35 dark:text-amber-100">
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
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#8a7f73] dark:text-[#9fa2c4]">
                  Original ({chapter.sourceLanguage})
                </p>
                {originalParagraphs.map((para, idx) => (
                  <div
                    key={idx}
                    className="group rounded-2xl border border-[#efe8de] bg-[#fcfaf7] p-3.5 dark:border-[#2a2c4f] dark:bg-[#171934]"
                  >
                    <p className="font-serif text-[15px] leading-7 text-[#26211d] dark:text-[#e6e7f7]">
                      {renderHighlightedParagraph(para, activeConcept)}
                    </p>
                    <button
                      type="button"
                      onClick={() => void handleSpeak(para, `orig-${idx}`, chapter.sourceLanguage)}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-[#6e6459] ring-1 ring-[#e4dcd0] hover:text-[#e05a1f] dark:bg-[#121428] dark:text-[#cbd0ed] dark:ring-[#2e3159]"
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
                    className="group rounded-2xl border border-[#f5d5c6] bg-[#fffaf7] p-3.5 dark:border-[#422a3a] dark:bg-[#1d172c]"
                  >
                    <p className="text-[15px] leading-7 text-[#171412] dark:text-[#f2f3fc]">{para}</p>
                    <button
                      type="button"
                      onClick={() => void handleSpeak(para, `tr-${idx}`, targetLanguage)}
                      className="mt-2 inline-flex items-center gap-1 rounded-lg bg-white px-2 py-0.5 text-[11px] font-medium text-[#6e6459] ring-1 ring-[#f3d4c4] hover:text-[#e05a1f] dark:bg-[#121428] dark:text-[#cbd0ed] dark:ring-[#3a2a3f]"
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
                          ? "border-[#e05a1f] bg-[#fff7f2] dark:bg-[#2a1824]"
                          : "border-[#efe8de] bg-[#fcfaf7] hover:bg-white dark:border-[#2a2c4f] dark:bg-[#171934] dark:hover:bg-[#1d1f3f]"
                      }`}
                    >
                      <p className="font-serif text-[15px] leading-7 text-[#1f1b18] dark:text-[#f0f1fa]">
                        {activeTranslatedText
                          ? para
                          : renderHighlightedParagraph(para, activeConcept)}
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleSpeak(para, key, readingLang)}
                        className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1 text-[11px] font-semibold text-[#5c534a] ring-1 ring-[#e4dcd0] hover:text-[#e05a1f] dark:bg-[#121428] dark:text-[#cbd0ed] dark:ring-[#2e3159]"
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
            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl border border-[#efe8de] bg-[#faf7f2] p-3 dark:border-[#2a2c4f] dark:bg-[#0e1022]">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#7c7166] dark:text-[#9fa2c4]">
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
                        : "bg-white text-[#171412] ring-1 ring-[#e4dcd0] hover:ring-[#e05a1f] dark:bg-[#191b38] dark:text-[#e6e7f7] dark:ring-[#2e3159]"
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
