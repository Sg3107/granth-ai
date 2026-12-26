"use client";

import { useEffect, useState } from "react";
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Headphones,
  HelpCircle,
  Layers,
  LayoutList,
  Lightbulb,
  Mic,
  RotateCw,
  Sparkles,
  Volume2,
  XCircle,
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

type StudioTab = "cards" | "quiz" | "voice" | "commute";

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
  const [speakingCard, setSpeakingCard] = useState<string | null>(null);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  // Prefer chapter starter cards if saved cards lack explanations; merge cleanly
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

  const quizList = chapter.quiz ?? [];
  const dueCount = allFlashcards.filter((c) => c.nextReviewAt <= Date.now()).length;

  useEffect(() => {
    setCardIndex(0);
    setIsCardFlipped(false);
    setQuizAnswers({});
  }, [chapter.id]);

  useEffect(() => {
    if (activeTab !== "voice") {
      onDisableBlur();
    }
  }, [activeTab, onDisableBlur]);

  const safeIndex = displayCards.length > 0 ? Math.min(cardIndex, displayCards.length - 1) : 0;
  const currentCard = displayCards[safeIndex];

  const quizCorrectCount = quizList.filter((q) => quizAnswers[q.id] === q.correctIndex).length;
  const quizAnsweredCount = quizList.filter((q) => quizAnswers[q.id] !== undefined).length;

  const handleSpeakCard = async (card: GeneratedFlashcardDraft, key: string, includeExplanation: boolean) => {
    if (speakingCard === key) {
      stopAllAudio();
      setSpeakingCard(null);
      return;
    }
    setSpeakingCard(key);
    try {
      const text = includeExplanation
        ? `Answer: ${card.back}. ${card.explanation ?? ""} Memory hook: ${card.memoryHook}`
        : card.front;
      await speakTextWithBulbul({
        text,
        targetLanguageCode: preferredLanguage,
        onTelemetry,
      });
    } finally {
      setSpeakingCard(null);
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

  return (
    <div className="flex flex-col overflow-hidden rounded-3xl border border-[#e4dcd0] bg-white shadow-[0_10px_35px_-15px_rgba(23,20,18,0.08)]">
      {/* Studio Tab Header */}
      <div className="border-b border-[#efe8de] bg-gradient-to-r from-[#fffaf5] to-white px-4 py-3.5 sm:px-5">
        <div className="mb-2.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#e05a1f]">
              2 · Interactive Practice & Recall
            </span>
            {chapter.genre && (
              <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${currentTheme.pill}`}>
                {chapter.genre}
              </span>
            )}
          </div>
          <span className="text-[11px] font-medium text-[#7a7167]">
            {displayCards.length} cards · {quizList.length} quiz Qs
          </span>
        </div>

        <div className="grid grid-cols-2 gap-1.5 rounded-2xl bg-[#f5f0e8] p-1 sm:grid-cols-4">
          <button
            type="button"
            onClick={() => setActiveTab("cards")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
              activeTab === "cards"
                ? "bg-[#171412] text-white shadow-xs"
                : "text-[#5c534a] hover:text-[#171412]"
            }`}
          >
            <Layers className="h-3.5 w-3.5 text-[#ff8b52]" />
            Cards ({displayCards.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("quiz")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
              activeTab === "quiz"
                ? "bg-[#171412] text-white shadow-xs"
                : "text-[#5c534a] hover:text-[#171412]"
            }`}
          >
            <HelpCircle className="h-3.5 w-3.5 text-[#ff8b52]" />
            Quiz ({quizList.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("voice")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
              activeTab === "voice"
                ? "bg-[#171412] text-white shadow-xs"
                : "text-[#5c534a] hover:text-[#171412]"
            }`}
          >
            <Mic className="h-3.5 w-3.5 text-[#ff8b52]" />
            Voice Test
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("commute")}
            className={`inline-flex items-center justify-center gap-1.5 rounded-xl px-2.5 py-2 text-xs font-bold transition ${
              activeTab === "commute"
                ? "bg-[#171412] text-white shadow-xs"
                : "text-[#5c534a] hover:text-[#171412]"
            }`}
          >
            <Headphones className="h-3.5 w-3.5 text-[#ff8b52]" />
            Audio ({dueCount})
          </button>
        </div>
      </div>

      {/* Tab Body */}
      {activeTab === "cards" && (
        <div className="p-5">
          {!currentCard ? (
            <div className="rounded-2xl border border-dashed border-[#dfd7cb] bg-[#faf7f2] py-14 text-center">
              <Sparkles className="mx-auto mb-2 h-6 w-6 text-[#e05a1f]" />
              <p className="text-sm font-semibold text-[#171412]">No cards for this section yet</p>
              <p className="mt-1 text-xs text-[#6e6459]">
                Pick your page range and click <strong>&ldquo;Analyze Pages &amp; Build Cards&rdquo;</strong> on the left to generate genre-tailored cards &amp; explanations.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Toolbar: View Mode + Audio + Commute */}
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
                      onClick={() =>
                        void handleSpeakCard(currentCard, `deck-${safeIndex}`, isCardFlipped)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfd7cb] bg-white px-3 py-1.5 text-xs font-semibold text-[#171412] hover:border-[#e05a1f]"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#e05a1f]" />
                      {speakingCard === `deck-${safeIndex}`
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
                  {/* Spacious Interactive 3D Flip Card */}
                  <div
                    onClick={() => setIsCardFlipped((f) => !f)}
                    className="perspective-1000 h-[360px] cursor-pointer"
                  >
                    <div
                      className={`preserve-3d relative h-full w-full transition-transform duration-500 ${
                        isCardFlipped ? "rotate-y-180" : ""
                      }`}
                    >
                      {/* Front Face */}
                      <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-3xl border border-[#e4dcd0] bg-gradient-to-br from-[#fcfaf7] via-white to-[#fff5ee]/60 p-6 shadow-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${currentTheme.pill}`}
                            >
                              {currentCard.genre || chapter.genre || chapter.subject}
                            </span>
                            {currentCard.conceptTag && (
                              <span className="rounded-full bg-[#f4efe7] px-2.5 py-0.5 text-[10px] font-semibold text-[#524a42]">
                                {currentCard.conceptTag}
                              </span>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-bold text-[#e05a1f]">
                            <RotateCw className="h-3.5 w-3.5" /> Flip for Explanation
                          </span>
                        </div>

                        <div className="my-auto py-3">
                          <p className="font-serif text-xl font-bold leading-snug text-[#171412] sm:text-2xl">
                            {currentCard.front}
                          </p>
                        </div>

                        <div className="flex items-center justify-between border-t border-[#efe8de] pt-3 text-xs text-[#7a7167]">
                          <span>Recall the core idea in your own words, then flip.</span>
                          <span className="font-mono text-[11px] font-semibold">
                            #{safeIndex + 1}
                          </span>
                        </div>
                      </div>

                      {/* Back Face: Direct Answer + Genre-Aware Deep Explanation + Memory Hook */}
                      <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-3xl border border-[#e05a1f]/40 bg-gradient-to-br from-[#fffaf6] to-white p-5 shadow-sm">
                        <div className="flex items-center justify-between gap-2 border-b border-[#efe8de] pb-2.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${currentTheme.pill}`}
                            >
                              {currentCard.genre || chapter.genre || "Concept"}
                            </span>
                            {currentCard.conceptTag && (
                              <span className="text-xs font-bold text-[#171412]">
                                {currentCard.conceptTag}
                              </span>
                            )}
                          </div>
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#7a7167]">
                            <RotateCw className="h-3 w-3 text-[#e05a1f]" /> Prompt
                          </span>
                        </div>

                        <div className="my-2 flex-1 space-y-3 overflow-y-auto pr-1">
                          <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-[#8a7f73]">
                              Direct Answer
                            </p>
                            <p className="mt-0.5 text-sm font-semibold leading-relaxed text-[#171412]">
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

                        <div className="flex items-center gap-2 rounded-xl bg-[#fff0e8] px-3 py-2 text-xs font-semibold text-[#9a3412]">
                          <Lightbulb className="h-3.5 w-3.5 shrink-0 text-[#e05a1f]" />
                          <span className="truncate">{currentCard.memoryHook}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Next / Prev + Dots */}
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
                /* Structured All-Explanations Study Sheet View */
                <div className="max-h-[460px] space-y-3.5 overflow-y-auto pr-1">
                  {displayCards.map((fc, idx) => {
                    const theme = getGenreTheme(fc.genre || chapter.genre);
                    return (
                      <div
                        key={idx}
                        className="rounded-2xl border border-[#e4dcd0] bg-[#fcfaf7] p-4 shadow-2xs"
                      >
                        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="flex h-5 w-5 items-center justify-center rounded-md bg-[#171412] font-mono text-[10px] font-bold text-white">
                              {idx + 1}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${theme.pill}`}
                            >
                              {fc.genre || chapter.genre || chapter.subject}
                            </span>
                            {fc.conceptTag && (
                              <span className="text-xs font-bold text-[#171412]">
                                {fc.conceptTag}
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleSpeakCard(fc, `sheet-${idx}`, true)}
                            className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[11px] font-semibold text-[#524a42] ring-1 ring-[#e4dcd0] hover:text-[#e05a1f]"
                          >
                            <Volume2 className="h-3 w-3 text-[#e05a1f]" />
                            {speakingCard === `sheet-${idx}` ? "Stop" : "Listen"}
                          </button>
                        </div>

                        <p className="font-serif text-base font-bold text-[#171412]">{fc.front}</p>
                        <p className="mt-1.5 text-xs font-semibold text-[#2d2824]">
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

              {/* Nudge to Voice Test */}
              <div className="flex items-center justify-between rounded-2xl border border-[#efe8de] bg-[#faf7f2] px-4 py-3 text-xs">
                <span className="text-[#524a42]">Ready to test yourself without looking?</span>
                <button
                  type="button"
                  onClick={() => setActiveTab("voice")}
                  className="inline-flex items-center gap-1.5 font-bold text-[#e05a1f] hover:underline"
                >
                  <Mic className="h-3.5 w-3.5" />
                  Take Voice Feynman Test →
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === "quiz" && (
        <div className="max-h-[580px] space-y-4 overflow-y-auto p-5">
          {quizList.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#dfd7cb] bg-[#faf7f2] py-14 text-center text-sm text-[#6e6459]">
              Click <strong>&ldquo;Analyze Pages &amp; Build Cards&rdquo;</strong> on the left to generate quiz questions.
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between rounded-2xl bg-[#faf7f2] px-4 py-2.5 text-xs">
                <span className="font-bold text-[#171412]">Quick Comprehension Check</span>
                <span className="font-mono font-bold text-[#e05a1f]">
                  Score: {quizCorrectCount}/{quizList.length} ({quizAnsweredCount} answered)
                </span>
              </div>

              {quizList.map((q, qIdx) => {
                const chosen = quizAnswers[q.id];
                const isAnswered = chosen !== undefined;
                return (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-[#e4dcd0] bg-[#fcfaf7] p-4"
                  >
                    <p className="font-serif text-base font-bold text-[#171412]">
                      {qIdx + 1}. {q.question}
                    </p>
                    <div className="mt-3 space-y-2">
                      {q.options.map((opt, optIdx) => {
                        const isPicked = chosen === optIdx;
                        const isRight = q.correctIndex === optIdx;
                        let style =
                          "border-[#e4dcd0] bg-white text-[#2b2622] hover:border-[#e05a1f]";
                        if (isAnswered) {
                          if (isRight) {
                            style = "border-emerald-400 bg-emerald-50 text-emerald-950 font-semibold";
                          } else if (isPicked && !isRight) {
                            style = "border-red-300 bg-red-50 text-red-900";
                          } else {
                            style = "border-[#ece4d8] bg-white/60 text-[#8a7f73]";
                          }
                        }

                        return (
                          <button
                            key={optIdx}
                            type="button"
                            disabled={isAnswered}
                            onClick={() =>
                              setQuizAnswers((prev) => ({ ...prev, [q.id]: optIdx }))
                            }
                            className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left text-xs transition ${style}`}
                          >
                            <span>{opt}</span>
                            {isAnswered && isRight && (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                            )}
                            {isAnswered && isPicked && !isRight && (
                              <XCircle className="h-4 w-4 shrink-0 text-red-500" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                    {isAnswered && (
                      <p className="mt-3 rounded-xl bg-white px-3 py-2 text-xs text-[#524a42] ring-1 ring-[#ece4d8]">
                        <strong className="text-[#171412]">Why:</strong> {q.explanation}
                      </p>
                    )}
                  </div>
                );
              })}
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
          cards={allFlashcards}
          preferredLanguage={preferredLanguage}
          onReviewCard={onReviewCard}
          onDeleteCard={onDeleteCard}
          onTelemetry={onTelemetry}
        />
      )}
    </div>
  );
}
