"use client";

import { useEffect, useState } from "react";
import {
  BookmarkCheck,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Layers,
  LayoutList,
  Lightbulb,
  Mic,
  RotateCw,
  Sparkles,
  Square,
  Volume2,
} from "lucide-react";
import { CommuteDeck } from "@/components/CommuteDeck";
import { VoiceRecallPanel } from "@/components/VoiceRecallPanel";
import { speakTextWithBulbul, stopAllAudio } from "@/lib/audio";
import type {
  Chapter,
  Flashcard,
  GeneratedFlashcardDraft,
  LanguageCode,
  TelemetryEntry,
} from "@/lib/types";

type StudioTab = "cards" | "takeaways" | "voice" | "commute";

interface StudyStudioPanelProps {
  chapter: Chapter;
  preferredLanguage: LanguageCode;
  allFlashcards: Flashcard[];
  onTelemetry: (entry: TelemetryEntry) => void;
  onSaveFlashcards: (cards: Flashcard[]) => void;
  onReviewCard: (cardId: string, remembered: boolean) => void;
  onDeleteCard: (cardId: string) => void;
  onRecallCompleted: () => void;
  onEnableBlur: () => void;
  onDisableBlur: () => void;
}

function getGenreTheme(genre?: string) {
  const g = (genre ?? "").toLowerCase();
  if (g.includes("philosoph") || g.includes("ethic") || g.includes("spirit")) {
    return {
      pill: "bg-purple-100/90 text-purple-900 ring-1 ring-purple-200",
      box: "border-purple-200 bg-purple-50/70 text-purple-950",
      accentText: "text-purple-800",
      explainLabel: "Philosophical Insight",
    };
  }
  if (g.includes("science") && !g.includes("cognitive")) {
    return {
      pill: "bg-emerald-100/90 text-emerald-900 ring-1 ring-emerald-200",
      box: "border-emerald-200 bg-emerald-50/70 text-emerald-950",
      accentText: "text-emerald-800",
      explainLabel: "Scientific Mechanism",
    };
  }
  if (g.includes("law") || g.includes("govern") || g.includes("econom") || g.includes("histor")) {
    return {
      pill: "bg-indigo-100/90 text-indigo-900 ring-1 ring-indigo-200",
      box: "border-indigo-200 bg-indigo-50/70 text-indigo-950",
      accentText: "text-indigo-800",
      explainLabel: "Core Rationale & Context",
    };
  }
  return {
    pill: "bg-[#fff0e8] text-[#9a3412] ring-1 ring-[#f3d4c4]",
    box: "border-[#f3d4c4] bg-[#fff6f1] text-[#3a261c]",
    accentText: "text-[#c84d17]",
    explainLabel: "Concept Explanation",
  };
}

export function StudyStudioPanel({
  chapter,
  preferredLanguage,
  allFlashcards,
  onTelemetry,
  onSaveFlashcards,
  onReviewCard,
  onDeleteCard,
  onRecallCompleted,
  onEnableBlur,
  onDisableBlur,
}: StudyStudioPanelProps) {
  const [activeTab, setActiveTab] = useState<StudioTab>("cards");
  const [cardsLayout, setCardsLayout] = useState<"deck" | "sheet">("deck");
  const [cardIndex, setCardIndex] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [rememberedIds, setRememberedIds] = useState<Record<string, boolean>>({});

  const chapterSavedCards = allFlashcards.filter((c) => c.chapterId === chapter.id);
  const savedHaveExplanations = chapterSavedCards.some((c) => Boolean(c.explanation));
  const displayCards: GeneratedFlashcardDraft[] =
    chapterSavedCards.length > 0 && savedHaveExplanations
      ? chapterSavedCards.map((c) => ({
          front: c.front,
          back: c.back,
          explanation: c.explanation,
          conceptTag: c.conceptTag,
          genre: c.genre || chapter.genre,
          memoryHook: c.memoryHook,
        }))
      : chapter.starterFlashcards ??
        chapterSavedCards.map((c) => ({
          front: c.front,
          back: c.back,
          explanation: c.explanation,
          conceptTag: c.conceptTag,
          genre: c.genre || chapter.genre,
          memoryHook: c.memoryHook,
        }));

  const takeaways = chapter.keyTakeaways ?? [];
  const bookAudioCount = chapterSavedCards.length;

  useEffect(() => {
    setCardIndex(0);
    setIsCardFlipped(false);
  }, [chapter.id]);

  useEffect(() => {
    if (activeTab !== "voice") {
      onDisableBlur();
    }
  }, [activeTab, onDisableBlur]);

  const safeIndex = displayCards.length > 0 ? Math.min(cardIndex, displayCards.length - 1) : 0;
  const currentCard = displayCards[safeIndex];

  const rememberedCount = takeaways.filter((t) => rememberedIds[`${chapter.id}:${t.id}`]).length;

  const handleSpeakText = async (text: string, key: string) => {
    if (speakingKey === key) {
      stopAllAudio();
      setSpeakingKey(null);
      return;
    }
    setSpeakingKey(key);
    try {
      await speakTextWithBulbul({
        text: text.slice(0, 1200),
        targetLanguageCode: preferredLanguage,
        onTelemetry,
      });
    } finally {
      setSpeakingKey(null);
    }
  };

  const handleAddDeckToCommute = () => {
    if (displayCards.length === 0) return;
    const newCards: Flashcard[] = displayCards.map((d, idx) => ({
      id: `fc-${chapter.id}-${Date.now()}-${idx}`,
      chapterId: chapter.id,
      chapterTitle: chapter.title,
      language: preferredLanguage,
      front: d.front,
      back: d.back,
      explanation: d.explanation,
      conceptTag: d.conceptTag,
      genre: d.genre || chapter.genre,
      memoryHook: d.memoryHook,
      easeFactor: 2.5,
      intervalDays: 1,
      repetitions: 0,
      nextReviewAt: Date.now() - 1000,
      lastMasteryProb: 0.7,
    }));
    onSaveFlashcards(newCards);
    setActiveTab("commute");
  };

  const currentTheme = getGenreTheme(currentCard?.genre || chapter.genre);
  const chapterTheme = getGenreTheme(chapter.genre);

  return (
    <div className="flex flex-col overflow-hidden rounded-[28px] border border-[#e3e0f0] bg-white shadow-[0_16px_45px_-20px_rgba(17,18,38,0.14)] dark:border-[#2a2c4f] dark:bg-[#121428]">
      {/* Studio Tab Header */}
      <div className="border-b border-[#ece9f6] bg-gradient-to-r from-[#f8f7ff] via-white to-[#fff6f2] px-4 py-3.5 dark:border-[#242648] dark:from-[#161834] dark:via-[#121428] dark:to-[#1d1527] sm:px-5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#e05a1f]">
              2 · Interactive Practice & Recall
            </span>
            {chapter.genre && (
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${chapterTheme.pill}`}>
                {chapter.genre}
              </span>
            )}
          </div>
          <span className="text-[11px] font-medium text-[#7a7167] dark:text-[#9fa2c4]">
            {displayCards.length} cards · {takeaways.length} takeaways
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#f3f2fa] p-1 dark:bg-[#0d0e1f] sm:grid-cols-4">
          <button
            type="button"
            onClick={() => setActiveTab("cards")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
              activeTab === "cards"
                ? "bg-[#111226] text-white shadow-xs dark:bg-[#5b4bff]"
                : "text-[#5d5f78] hover:text-[#111226] dark:text-[#9fa2c4] dark:hover:text-white"
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-[#ff7a45]" />
            Cards ({displayCards.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("takeaways")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
              activeTab === "takeaways"
                ? "bg-[#111226] text-white shadow-xs dark:bg-[#5b4bff]"
                : "text-[#5d5f78] hover:text-[#111226] dark:text-[#9fa2c4] dark:hover:text-white"
            }`}
          >
            <BookmarkCheck className="h-3.5 w-3.5 text-[#a78bfa]" />
            Takeaways ({takeaways.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("voice")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
              activeTab === "voice"
                ? "bg-[#111226] text-white shadow-xs dark:bg-[#5b4bff]"
                : "text-[#5d5f78] hover:text-[#111226] dark:text-[#9fa2c4] dark:hover:text-white"
            }`}
          >
            <Mic className="h-3.5 w-3.5 text-[#ff7a45]" />
            Voice Test
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("commute")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
              activeTab === "commute"
                ? "bg-[#111226] text-white shadow-xs dark:bg-[#5b4bff]"
                : "text-[#5d5f78] hover:text-[#111226] dark:text-[#9fa2c4] dark:hover:text-white"
            }`}
          >
            <Headphones className="h-3.5 w-3.5 text-[#a78bfa]" />
            Audio ({bookAudioCount})
          </button>
        </div>
      </div>

      {/* Tab 1: Genre-Aware 3D Cards & Explanations */}
      {activeTab === "cards" && (
        <div className="p-5">
          {!currentCard ? (
            <div className="rounded-2xl border border-dashed border-[#dfd7cb] bg-[#faf7f2] py-14 text-center dark:border-[#2e3159] dark:bg-[#161834]">
              <Sparkles className="mx-auto mb-2 h-6 w-6 text-[#e05a1f]" />
              <p className="text-sm font-semibold text-[#171412] dark:text-white">No cards for this section yet</p>
              <p className="mt-1 text-xs text-[#6e6459] dark:text-[#9fa2c4]">
                Pick your page range and click <strong>&ldquo;Analyze Pages &amp; Build Cards&rdquo;</strong> on the left to generate genre-tailored cards &amp; takeaways.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-xl border border-[#dfd7cb] bg-[#faf7f2] p-0.5 text-[11px]">
                    <button
                      type="button"
                      onClick={() => setCardsLayout("deck")}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition ${
                        cardsLayout === "deck" ? "bg-white text-[#171412] shadow-xs" : "text-[#665e56]"
                      }`}
                    >
                      <Layers className="h-3 w-3" /> 3D Flip Deck
                    </button>
                    <button
                      type="button"
                      onClick={() => setCardsLayout("sheet")}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition ${
                        cardsLayout === "sheet" ? "bg-white text-[#171412] shadow-xs" : "text-[#665e56]"
                      }`}
                    >
                      <LayoutList className="h-3 w-3" /> All Explanations
                    </button>
                  </div>

                  {cardsLayout === "deck" && (
                    <span className="rounded-full bg-[#faf7f2] px-2.5 py-1 font-mono text-[11px] font-bold text-[#524a42] ring-1 ring-[#e4dcd0]">
                      {safeIndex + 1}/{displayCards.length}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {cardsLayout === "deck" && (
                    <button
                      type="button"
                      onClick={() => {
                        const txt = isCardFlipped
                          ? `Answer: ${currentCard.back}. ${currentCard.explanation ?? ""} Memory hook: ${currentCard.memoryHook}`
                          : currentCard.front;
                        void handleSpeakText(txt, `deck-${safeIndex}`);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfd7cb] bg-white px-3 py-1.5 text-xs font-semibold text-[#171412] hover:border-[#e05a1f]"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#e05a1f]" />
                      {speakingKey === `deck-${safeIndex}`
                        ? "Stop"
                        : isCardFlipped
                          ? "Hear Explanation"
                          : "Hear Prompt"}
                    </button>
                  )}

                  {chapterSavedCards.length === 0 && (
                    <button
                      type="button"
                      onClick={handleAddDeckToCommute}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#e05a1f] px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#c84d17]"
                    >
                      <Headphones className="h-3.5 w-3.5" />
                      Save to Audio Deck
                    </button>
                  )}
                </div>
              </div>

              {cardsLayout === "deck" ? (
                <>
                  <div
                    onClick={() => setIsCardFlipped((f) => !f)}
                    className="perspective-1000 h-[360px] cursor-pointer"
                  >
                    <div
                      className={`preserve-3d relative h-full w-full transition-transform duration-500 ${
                        isCardFlipped ? "rotate-y-180" : ""
                      }`}
                    >
                      {/* Front */}
                      <div className="backface-hidden cover-sheen absolute inset-0 flex flex-col justify-between rounded-3xl border border-[#dcd8ee] bg-gradient-to-br from-[#ffffff] via-[#f8f7ff] to-[#fff4ef]/75 p-6 shadow-[0_14px_32px_-16px_rgba(91,75,255,0.25)] dark:border-[#343763] dark:from-[#191b3a] dark:via-[#141630] dark:to-[#23172b]">
                        <div className="pointer-events-none absolute inset-x-6 top-0 h-0.5 bg-gradient-to-r from-transparent via-[#5b4bff]/45 to-transparent" />
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${currentTheme.pill}`}
                            >
                              {currentCard.genre || chapter.genre || chapter.subject}
                            </span>
                            {currentCard.conceptTag && (
                              <span className="rounded-full bg-[#f4efe7] px-2.5 py-0.5 text-[10px] font-semibold text-[#524a42] dark:bg-[#23264d] dark:text-[#cbd0ed]">
                                {currentCard.conceptTag}
                              </span>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#e05a1f]">
                            <RotateCw className="h-3.5 w-3.5" /> Flip for Explanation
                          </span>
                        </div>

                        <div className="my-auto py-3">
                          <p className="font-serif text-xl font-bold leading-snug text-[#171412] dark:text-white sm:text-2xl">
                            {currentCard.front}
                          </p>
                        </div>

                        <div className="flex items-center justify-between border-t border-[#efe8de] pt-3 text-xs text-[#7a7167] dark:border-[#2a2c4f] dark:text-[#9fa2c4]">
                          <span>Recall the core idea in your own words, then flip.</span>
                          <span className="font-mono text-[11px] font-semibold">
                            #{safeIndex + 1}
                          </span>
                        </div>
                      </div>

                      {/* Back */}
                      <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-3xl border border-[#e05a1f]/40 bg-gradient-to-br from-[#fffaf6] to-white p-5 shadow-sm dark:border-[#ff7a45]/40 dark:from-[#1f172b] dark:to-[#13152a]">
                        <div className="flex items-center justify-between gap-2 border-b border-[#efe8de] pb-2.5 dark:border-[#2a2c4f]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${currentTheme.pill}`}
                            >
                              {currentCard.genre || chapter.genre || "Concept"}
                            </span>
                            {currentCard.conceptTag && (
                              <span className="text-xs font-bold text-[#171412] dark:text-white">
                                {currentCard.conceptTag}
                              </span>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7a7167] dark:text-[#9fa2c4]">
                            <RotateCw className="h-3 w-3 text-[#e05a1f]" /> Prompt
                          </span>
                        </div>

                        <div className="my-2 flex-1 space-y-3 overflow-y-auto pr-1">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8a7f73] dark:text-[#9fa2c4]">
                              Direct Answer
                            </p>
                            <p className="mt-0.5 text-sm font-semibold leading-relaxed text-[#171412] dark:text-white">
                              {currentCard.back}
                            </p>
                          </div>

                          <div className={`rounded-2xl border p-3.5 ${currentTheme.box}`}>
                            <p
                              className={`mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider ${currentTheme.accentText}`}
                            >
                              <BookOpen className="h-3.5 w-3.5" />
                              {currentTheme.explainLabel}
                            </p>
                            <p className="text-xs leading-relaxed">
                              {currentCard.explanation ||
                                "Understand how this concept connects directly to the core argument and real-world mechanism of this chapter."}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 rounded-xl bg-[#fff0e8] px-3 py-2 text-xs font-semibold text-[#9a3412] dark:bg-[#2c1921] dark:text-[#ffab85]">
                          <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#e05a1f]" />
                          <span className="truncate">{currentCard.memoryHook}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setIsCardFlipped(false);
                        setCardIndex((i) => (i - 1 + displayCards.length) % displayCards.length);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl border border-[#e4dcd0] bg-white px-3.5 py-2 text-xs font-bold text-[#171412] hover:border-[#e05a1f]"
                    >
                      <ChevronLeft className="h-4 w-4" /> Prev
                    </button>

                    <div className="flex items-center gap-1.5">
                      {displayCards.map((_, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            setIsCardFlipped(false);
                            setCardIndex(i);
                          }}
                          className={`h-2 rounded-full transition-all ${
                            i === safeIndex ? "w-6 bg-[#e05a1f]" : "w-2 bg-[#dfd7cb]"
                          }`}
                        />
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setIsCardFlipped(false);
                        setCardIndex((i) => (i + 1) % displayCards.length);
                      }}
                      className="inline-flex items-center gap-1 rounded-xl bg-[#171412] px-3.5 py-2 text-xs font-bold text-white hover:bg-[#2d2723]"
                    >
                      Next <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>
                </>
              ) : (
                <div className="max-h-[460px] space-y-3.5 overflow-y-auto pr-1">
                  {displayCards.map((fc, idx) => {
                    const theme = getGenreTheme(fc.genre || chapter.genre);
                    return (
                      <div
                        key={idx}
                        style={{ animationDelay: `${Math.min(idx, 5) * 60}ms` }}
                        className="animate-card-deal rounded-2xl border border-[#e2d6c5] bg-[#fcf9f3] p-4 shadow-2xs transition hover:border-[#d3c2ac] hover:bg-white dark:border-[#2a2c4f] dark:bg-[#171934] dark:hover:border-[#5b4bff] dark:hover:bg-[#1c1e3e]"
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#171412] font-mono text-[10px] font-bold text-white dark:bg-[#5b4bff]">
                              {idx + 1}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${theme.pill}`}
                            >
                              {fc.genre || chapter.genre || chapter.subject}
                            </span>
                            {fc.conceptTag && (
                              <span className="text-xs font-bold text-[#171412] dark:text-white">
                                {fc.conceptTag}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void handleSpeakText(
                                `${fc.back}. ${fc.explanation ?? ""} ${fc.memoryHook}`,
                                `sheet-${idx}`
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-[#524a42] ring-1 ring-[#e4dcd0] hover:text-[#e05a1f] dark:bg-[#121428] dark:text-[#cbd0ed] dark:ring-[#2e3159]"
                          >
                            <Volume2 className="h-3 w-3 text-[#e05a1f]" />
                            {speakingKey === `sheet-${idx}` ? "Stop" : "Listen"}
                          </button>
                        </div>

                        <p className="font-serif text-base font-bold text-[#171412] dark:text-white">{fc.front}</p>
                        <p className="mt-1.5 text-xs font-semibold text-[#2d2824] dark:text-[#d5d7ee]">
                          Answer: {fc.back}
                        </p>

                        <div className={`mt-2.5 rounded-xl border p-3 ${theme.box}`}>
                          <p
                            className={`mb-0.5 text-[10px] font-bold uppercase tracking-wider ${theme.accentText}`}
                          >
                            {theme.explainLabel}
                          </p>
                          <p className="text-xs leading-relaxed">
                            {fc.explanation || fc.back}
                          </p>
                        </div>

                        <p className="mt-2 text-[11px] font-semibold text-[#b84210]">
                          Hook: {fc.memoryHook}
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="flex items-center justify-between rounded-2xl border border-[#efe8de] bg-[#faf7f2] px-4 py-3 text-xs">
                <span className="text-[#524a42]">Review key takeaways or test your voice recall next:</span>
                <button
                  type="button"
                  onClick={() => setActiveTab("takeaways")}
                  className="inline-flex items-center gap-1.5 font-bold text-[#e05a1f] hover:underline"
                >
                  <BookmarkCheck className="h-3.5 w-3.5" />
                  Important Things Learned →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Important Things Learned & To Remember (replaces Quiz) */}
      {activeTab === "takeaways" && (
        <div className="max-h-[580px] space-y-4 overflow-y-auto p-5">
          {takeaways.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#dfd7cb] bg-[#faf7f2] py-14 text-center text-sm text-[#6e6459]">
              Click <strong>&ldquo;Analyze Pages &amp; Build Cards&rdquo;</strong> on the left to distill the important things learned across your selected pages.
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#efe8de] bg-[#faf7f2] px-4 py-3">
                <div>
                  <p className="text-xs font-bold text-[#171412]">
                    Important Things Learned &amp; To Remember
                  </p>
                  <p className="font-mono text-[11px] text-[#7a7167]">
                    {rememberedCount}/{takeaways.length} key lessons marked remembered
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const script = takeaways
                      .map((t, i) => `Takeaway ${i + 1}: ${t.point} ${t.rememberCue}`)
                      .join(" ");
                    void handleSpeakText(script, "all-takeaways");
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfd7cb] bg-white px-3 py-1.5 text-xs font-semibold text-[#171412] hover:border-[#e05a1f]"
                >
                  {speakingKey === "all-takeaways" ? (
                    <>
                      <Square className="h-3 w-3 fill-current text-red-600" /> Stop Audio
                    </>
                  ) : (
                    <>
                      <Volume2 className="h-3.5 w-3.5 text-[#e05a1f]" /> Hear All Takeaways
                    </>
                  )}
                </button>
              </div>

              <div className="space-y-3">
                {takeaways.map((item, idx) => {
                  const key = `${chapter.id}:${item.id}`;
                  const checked = Boolean(rememberedIds[key]);
                  return (
                    <div
                      key={item.id}
                      style={{ animationDelay: `${Math.min(idx, 5) * 65}ms` }}
                      className={`animate-card-deal rounded-2xl border p-4 transition-all duration-200 ${
                        checked
                          ? "border-emerald-300 bg-emerald-50/45 shadow-2xs dark:border-emerald-700/60 dark:bg-emerald-950/35"
                          : "border-[#e2d6c5] bg-[#fcf9f3] hover:-translate-y-0.5 hover:border-[#d3c2ac] hover:bg-white hover:shadow-xs dark:border-[#2a2c4f] dark:bg-[#171934] dark:hover:border-[#5b4bff] dark:hover:bg-[#1c1e3e]"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#171412] font-mono text-[11px] font-bold text-white dark:bg-[#5b4bff]">
                            {idx + 1}
                          </span>
                          <div>
                            {item.sourcePages && (
                              <span className="mb-1 inline-block rounded-full bg-[#f4efe7] px-2 py-0.5 font-mono text-[10px] font-bold text-[#665e56] dark:bg-[#23264d] dark:text-[#cbd0ed]">
                                {item.sourcePages}
                              </span>
                            )}
                            <h3 className="font-serif text-base font-bold leading-snug text-[#171412] dark:text-white">
                              {item.point}
                            </h3>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            setRememberedIds((prev) => ({ ...prev, [key]: !prev[key] }))
                          }
                          className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                            checked
                              ? "bg-emerald-600 text-white"
                              : "bg-white text-[#524a42] ring-1 ring-[#e4dcd0] hover:ring-emerald-500"
                          }`}
                        >
                          <CheckCircle2 className="h-3 w-3" />
                          {checked ? "Locked In" : "Remembered"}
                        </button>
                      </div>

                      <div className={`mt-2.5 ml-8 rounded-xl border p-3 ${chapterTheme.box}`}>
                        <p
                          className={`mb-0.5 text-[10px] font-bold uppercase tracking-wider ${chapterTheme.accentText}`}
                        >
                          Explanation &amp; Relevance
                        </p>
                        <p className="text-xs leading-relaxed">{item.whyItMatters}</p>
                      </div>

                      <div className="mt-2.5 ml-8 flex items-center gap-2 rounded-xl border border-[#f3d4c4] bg-[#fff5ee] px-3 py-1.5 text-xs font-semibold text-[#9a3412]">
                        <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#e05a1f]" />
                        <span>{item.rememberCue}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      )}

      {activeTab === "voice" && (
        <VoiceRecallPanel
          embedded
          chapter={chapter}
          preferredLanguage={preferredLanguage}
          onTelemetry={onTelemetry}
          onSaveFlashcards={onSaveFlashcards}
          onRecallCompleted={onRecallCompleted}
          onEnableBlur={onEnableBlur}
        />
      )}

      {activeTab === "commute" && (
        <CommuteDeck
          embedded
          bookId={chapter.id}
          bookTitle={chapter.title}
          cards={chapterSavedCards}
          preferredLanguage={preferredLanguage}
          onReviewCard={onReviewCard}
          onDeleteCard={onDeleteCard}
          onTelemetry={onTelemetry}
        />
      )}
    </div>
  );
}
