"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Headphones,
  HelpCircle,
  Layers,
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
  const [cardIndex, setCardIndex] = useState(0);
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const [speakingCard, setSpeakingCard] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState<Record<string, number>>({});

  // Combine chapter starter cards + any saved deck cards for this chapter
  const chapterSavedCards = allFlashcards.filter((c) => c.chapterId === chapter.id);
  const displayCards: GeneratedFlashcardDraft[] =
    chapterSavedCards.length > 0
      ? chapterSavedCards.map((c) => ({
          front: c.front,
          back: c.back,
          memoryHook: c.memoryHook,
        }))
      : chapter.starterFlashcards ?? [];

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

  const handleSpeakCard = async () => {
    if (!currentCard) return;
    if (speakingCard) {
      stopAllAudio();
      setSpeakingCard(false);
      return;
    }
    setSpeakingCard(true);
    try {
      const text = isCardFlipped
        ? `Answer: ${currentCard.back}. Memory hook: ${currentCard.memoryHook}`
        : currentCard.front;
      await speakTextWithBulbul({
        text,
        targetLanguageCode: preferredLanguage,
        onTelemetry,
      });
    } finally {
      setSpeakingCard(false);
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

  return (
    <div className="flex flex-col overflow-hidden rounded-3xl border border-[#e4dcd0] bg-white shadow-[0_10px_35px_-15px_rgba(23,20,18,0.08)]">
      {/* Studio Tab Header */}
      <div className="border-b border-[#efe8de] bg-gradient-to-r from-[#fffaf5] to-white px-4 py-3.5 sm:px-5">
        <div className="mb-2.5 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#e05a1f]">
            2 · Interactive Practice & Recall
          </span>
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
              <p className="text-sm font-semibold text-[#171412]">No cards for this chapter yet</p>
              <p className="mt-1 text-xs text-[#6e6459]">
                Click <strong>&ldquo;Re-Analyze & Build Cards&rdquo;</strong> on the left to generate instant flashcards & quiz questions.
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Carousel Controls */}
              <div className="flex items-center justify-between">
                <span className="rounded-full bg-[#faf7f2] px-3 py-1 font-mono text-xs font-bold text-[#524a42] ring-1 ring-[#e4dcd0]">
                  Card {safeIndex + 1} of {displayCards.length}
                </span>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleSpeakCard()}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#dfd7cb] bg-white px-3 py-1.5 text-xs font-semibold text-[#171412] hover:border-[#e05a1f]"
                  >
                    <Volume2 className="h-3.5 w-3.5 text-[#e05a1f]" />
                    {speakingCard ? "Stop" : isCardFlipped ? "Hear Answer" : "Hear Question"}
                  </button>
                  {chapterSavedCards.length === 0 && (
                    <button
                      type="button"
                      onClick={handleAddDeckToCommute}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-[#e05a1f] px-3 py-1.5 text-xs font-bold text-white shadow-xs hover:bg-[#c84d17]"
                    >
                      <Headphones className="h-3.5 w-3.5" />
                      Play in Commute Deck
                    </button>
                  )}
                </div>
              </div>

              {/* Big Interactive 3D Flip Card */}
              <div
                onClick={() => setIsCardFlipped((f) => !f)}
                className="perspective-1000 h-64 cursor-pointer"
              >
                <div
                  className={`preserve-3d relative h-full w-full transition-transform duration-500 ${
                    isCardFlipped ? "rotate-y-180" : ""
                  }`}
                >
                  {/* Front */}
                  <div className="backface-hidden absolute inset-0 flex flex-col justify-between rounded-3xl border border-[#e4dcd0] bg-gradient-to-br from-[#fcfaf7] to-[#fff4ec]/50 p-6 shadow-sm">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#8a7f73]">
                      <span>Active Recall Prompt</span>
                      <span className="inline-flex items-center gap-1 text-[#e05a1f]">
                        <RotateCw className="h-3.5 w-3.5" /> Click to flip
                      </span>
                    </div>
                    <p className="font-serif text-xl font-bold leading-snug text-[#171412]">
                      {currentCard.front}
                    </p>
                    <p className="text-xs text-[#7a7167]">
                      Try answering out loud in your own words, then flip to check.
                    </p>
                  </div>

                  {/* Back */}
                  <div className="backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-3xl border border-[#e05a1f]/40 bg-gradient-to-br from-[#fff7f2] to-white p-6 shadow-sm">
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-[#e05a1f]">
                      <span>Answer & Intuition</span>
                      <RotateCw className="h-3.5 w-3.5" />
                    </div>
                    <div className="space-y-3 overflow-y-auto pr-1">
                      <p className="text-base font-medium leading-relaxed text-[#171412]">
                        {currentCard.back}
                      </p>
                      <div className="rounded-2xl bg-[#fff0e8] px-3.5 py-2.5 text-xs font-semibold text-[#b84210]">
                        Memory Hook: {currentCard.memoryHook}
                      </div>
                    </div>
                    <p className="text-xs text-[#7a7167]">Click to flip back to prompt</p>
                  </div>
                </div>
              </div>

              {/* Next / Prev + Card Dots */}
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

              {/* Quick Nudge to Voice Test */}
              <div className="flex items-center justify-between rounded-2xl border border-[#efe8de] bg-[#faf7f2] px-4 py-3 text-xs">
                <span className="text-[#524a42]">
                  Ready to test yourself without looking?
                </span>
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
              Click <strong>&ldquo;Re-Analyze & Build Cards&rdquo;</strong> on the left to generate quiz questions for this chapter.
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
