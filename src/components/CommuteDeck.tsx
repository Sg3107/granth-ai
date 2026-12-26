"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Headphones,
  Play,
  RotateCcw,
  RotateCw,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import { speakTextWithBulbul, stopAllAudio } from "@/lib/audio";
import { formatIntervalLabel } from "@/lib/sm2";
import type { Flashcard, LanguageCode, TelemetryEntry } from "@/lib/types";

interface CommuteDeckProps {
  embedded?: boolean;
  bookId?: string;
  bookTitle?: string;
  cards: Flashcard[];
  preferredLanguage: LanguageCode;
  onReviewCard: (cardId: string, remembered: boolean) => void;
  onDeleteCard: (cardId: string) => void;
  onTelemetry: (entry: TelemetryEntry) => void;
}

export function CommuteDeck({
  embedded = false,
  bookId,
  bookTitle,
  cards,
  preferredLanguage,
  onReviewCard,
  onDeleteCard,
  onTelemetry,
}: CommuteDeckProps) {
  const [commutePlaying, setCommutePlaying] = useState(false);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [phaseLabel, setPhaseLabel] = useState<string>("");
  const [flippedIds, setFlippedIds] = useState<Record<string, boolean>>({});
  const abortRef = useRef(false);

  const dueCards = cards.filter((c) => c.nextReviewAt <= Date.now());
  const deckToPlay = dueCards.length > 0 ? dueCards : cards;

  useEffect(() => {
    abortRef.current = true;
    stopAllAudio();
    setCommutePlaying(false);
    setActiveCardId(null);
    setPhaseLabel("");
  }, [bookId]);

  useEffect(() => {
    return () => {
      abortRef.current = true;
      stopAllAudio();
    };
  }, []);

  const stopCommuteLoop = () => {
    abortRef.current = true;
    stopAllAudio();
    setCommutePlaying(false);
    setActiveCardId(null);
    setPhaseLabel("");
  };

  const startCommuteLoop = async () => {
    if (deckToPlay.length === 0) return;
    abortRef.current = false;
    setCommutePlaying(true);

    for (let i = 0; i < deckToPlay.length; i++) {
      const card = deckToPlay[i];
      if (abortRef.current) break;
      setActiveCardId(card.id);
      setFlippedIds((prev) => ({ ...prev, [card.id]: false }));
      setPhaseLabel(`Card ${i + 1}/${deckToPlay.length} · Speaking Question...`);

      try {
        await speakTextWithBulbul({
          text: `Question from ${card.chapterTitle}: ${card.front}`,
          targetLanguageCode: preferredLanguage,
          onTelemetry,
        });
      } catch {
        // continue gracefully
      }
      if (abortRef.current) break;

      for (let s = 3; s >= 1; s--) {
        if (abortRef.current) break;
        setPhaseLabel(`Card ${i + 1}/${deckToPlay.length} · Recall pause (${s}s)...`);
        await new Promise((r) => setTimeout(r, 1000));
      }
      if (abortRef.current) break;

      setFlippedIds((prev) => ({ ...prev, [card.id]: true }));
      setPhaseLabel(`Card ${i + 1}/${deckToPlay.length} · Speaking Answer & Hook...`);
      try {
        await speakTextWithBulbul({
          text: `Answer: ${card.back}. ${card.explanation ?? ""} Memory hook: ${card.memoryHook}`,
          targetLanguageCode: preferredLanguage,
          onTelemetry,
        });
      } catch {
        // continue
      }

      if (abortRef.current) break;
      await new Promise((r) => setTimeout(r, 850));
    }

    setCommutePlaying(false);
    setActiveCardId(null);
    setPhaseLabel("");
  };

  const playSingleCard = async (card: Flashcard) => {
    stopCommuteLoop();
    setActiveCardId(card.id);
    setFlippedIds((prev) => ({ ...prev, [card.id]: true }));
    setPhaseLabel("Playing card via Bulbul v4 Flash...");
    try {
      await speakTextWithBulbul({
        text: `${card.front}. ${card.back}`,
        targetLanguageCode: preferredLanguage,
        onTelemetry,
      });
    } finally {
      setActiveCardId(null);
      setPhaseLabel("");
    }
  };

  const toggleFlip = (id: string) => {
    setFlippedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section
      className={
        embedded
          ? "overflow-hidden"
          : "overflow-hidden rounded-3xl border border-[#e4dcd0] bg-white shadow-[0_10px_35px_-15px_rgba(23,20,18,0.08)]"
      }
    >
      {/* Header & Hands-Free Player */}
      <div
        className={`flex flex-wrap items-center justify-between gap-4 border-b border-[#efe8de] dark:border-[#242648] ${
          embedded
            ? "bg-[#faf7f2] px-5 py-3.5 dark:bg-[#0e1022]"
            : "bg-gradient-to-r from-[#fffaf5] to-white px-6 py-5 dark:from-[#161834] dark:to-[#121428]"
        }`}
      >
        <div className="flex items-center gap-3.5">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-[#e05a1f] to-[#f07d38] text-white shadow-sm">
            <Headphones className="h-5 w-5" />
          </div>
          <div>
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#e05a1f]">
              Step 3 · Bulbul v4 Flash Hands-Free Audio Deck
            </span>
            <h2 className="font-serif text-xl font-bold text-[#171412] dark:text-white">
              {bookTitle ? `${bookTitle} · ` : "Commute Revision "}({dueCards.length} due · {cards.length} total)
            </h2>
          </div>
        </div>

        <button
          type="button"
          disabled={deckToPlay.length === 0}
          onClick={() => (commutePlaying ? stopCommuteLoop() : void startCommuteLoop())}
          className={`inline-flex items-center gap-2 rounded-2xl px-5 py-2.5 text-xs font-bold text-white shadow-sm transition hover:-translate-y-0.5 ${
            commutePlaying
              ? "bg-red-600 hover:bg-red-700"
              : "bg-[#171412] hover:bg-[#2d2723]"
          } disabled:opacity-45`}
        >
          {commutePlaying ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" /> Stop Commute Player
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current text-[#ff8b52]" /> Start Hands-Free Audio Loop
            </>
          )}
        </button>
      </div>

      <div className="p-6">
        {/* Live Audio Bar */}
        {phaseLabel && (
          <div className="animate-fade-up mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#171412] px-4 py-3 text-xs text-white shadow-sm">
            <div className="flex items-center gap-3">
              <div className="flex h-4 items-end gap-0.5">
                <span className="eq-bar h-4 w-1 rounded-full bg-[#ff8b52]" />
                <span className="eq-bar h-2.5 w-1 rounded-full bg-[#ff8b52] [animation-delay:150ms]" />
                <span className="eq-bar h-3.5 w-1 rounded-full bg-[#ff8b52] [animation-delay:300ms]" />
                <span className="eq-bar h-2 w-1 rounded-full bg-[#ff8b52] [animation-delay:450ms]" />
              </div>
              <span className="font-semibold">{phaseLabel}</span>
            </div>
            <span className="rounded-full bg-white/10 px-2.5 py-0.5 font-mono text-[11px] text-[#ffab80]">
              bulbul:v4-flash · {preferredLanguage}
            </span>
          </div>
        )}

        {cards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#dcd8ee] bg-[#faf9fe] py-14 text-center text-sm text-[#5d5f78] dark:border-[#2e3159] dark:bg-[#161834] dark:text-[#9fa2c4]">
            No audio flashcards saved for this book yet. Analyze pages or complete a Voice Test for this book first.
          </div>
        ) : (
          <div className={embedded ? "grid gap-4 sm:grid-cols-2" : "grid gap-5 md:grid-cols-2 lg:grid-cols-3"}>
            {cards.map((card) => {
              const isDue = card.nextReviewAt <= Date.now();
              const isActive = activeCardId === card.id;
              const isFlipped = Boolean(flippedIds[card.id]);

              return (
                <div key={card.id} className="flex flex-col gap-2.5">
                  {/* 3D Flippable Flashcard */}
                  <div
                    onClick={() => toggleFlip(card.id)}
                    className="perspective-1000 h-64 cursor-pointer"
                  >
                    <div
                      className={`preserve-3d relative h-full w-full transition-transform duration-500 ${
                        isFlipped ? "rotate-y-180" : ""
                      }`}
                    >
                      {/* Front Face (Question) */}
                      <div
                        className={`backface-hidden cover-sheen absolute inset-0 flex flex-col justify-between rounded-2xl border p-4 shadow-xs ${
                          isActive
                            ? "border-[#5b4bff] bg-[#f7f6ff] ring-2 ring-[#e2dfff] dark:bg-[#1f1c45] dark:ring-[#5b4bff]/40"
                            : "border-[#dcd8ee] bg-gradient-to-br from-white to-[#f6f5fc] hover:border-[#b7b0e5] dark:border-[#2e3159] dark:from-[#181a36] dark:to-[#121428] dark:hover:border-[#5b4bff]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[10px] font-bold uppercase tracking-wider text-[#8a7f73] dark:text-[#9fa2c4]">
                            {card.chapterTitle}
                          </span>
                          <div className="flex shrink-0 items-center gap-1">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                                isDue
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              <Clock className="h-2.5 w-2.5" />
                              {isDue ? "Due" : formatIntervalLabel(card.intervalDays)}
                            </span>
                            <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[10px] font-bold text-[#5c534a] ring-1 ring-[#e4dcd0] dark:bg-[#101226] dark:text-[#cbd0ed] dark:ring-[#2e3159]">
                              {Math.round(card.lastMasteryProb * 100)}%
                            </span>
                          </div>
                        </div>

                        <p className="font-serif text-base font-bold leading-snug text-[#171412] dark:text-white">
                          {card.front}
                        </p>

                        <div className="flex items-center justify-between text-[11px] font-semibold text-[#e05a1f]">
                          <span>Tap card to flip</span>
                          <RotateCw className="h-3.5 w-3.5" />
                        </div>
                      </div>

                      {/* Back Face (Answer & Hook) */}
                      <div
                        className={`backface-hidden rotate-y-180 absolute inset-0 flex flex-col justify-between rounded-2xl border p-4 shadow-xs ${
                          isActive
                            ? "border-[#e05a1f] bg-[#fff4ec] ring-2 ring-[#fde2d4] dark:bg-[#2a1724]"
                            : "border-[#e05a1f]/40 bg-[#fffaf6] dark:border-[#ff7a45]/40 dark:bg-[#1a152a]"
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#e05a1f]">
                          <span>Answer & Memory Hook</span>
                          <RotateCw className="h-3 w-3" />
                        </div>

                        <div className="space-y-2 overflow-y-auto pr-1 text-xs leading-relaxed text-[#171412] dark:text-[#e6e7f7]">
                          {card.genre && (
                            <span className="inline-block rounded-full bg-[#fff0e8] px-2 py-0.5 text-[10px] font-bold uppercase text-[#9a3412] dark:bg-[#2e1a24] dark:text-[#ffab85]">
                              {card.genre}
                            </span>
                          )}
                          <p className="font-semibold">{card.back}</p>
                          {card.explanation && (
                            <p className="rounded-lg bg-white p-2 text-[11px] leading-relaxed text-[#4a423b] ring-1 ring-[#ece4d8] dark:bg-[#121428] dark:text-[#cbd0ed] dark:ring-[#2a2c4f]">
                              {card.explanation}
                            </p>
                          )}
                          <p className="rounded-lg bg-white px-2.5 py-1.5 font-semibold text-[#b84210] ring-1 ring-[#f3d4c4] dark:bg-[#211520] dark:text-[#ffab85] dark:ring-[#4a2b38]">
                            Hook: {card.memoryHook}
                          </p>
                        </div>

                        <span className="text-[11px] font-medium text-[#7a7167] dark:text-[#9fa2c4]">
                          Tap to view question
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Card Footer Actions */}
                  <div className="flex items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void playSingleCard(card)}
                        className="inline-flex items-center gap-1 rounded-xl border border-[#dfd7cb] bg-white px-2.5 py-1 text-xs font-semibold text-[#171412] transition hover:border-[#e05a1f]"
                      >
                        <Volume2 className="h-3.5 w-3.5 text-[#e05a1f]" />
                        Play
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCard(card.id)}
                        className="rounded-xl p-1.5 text-[#8a7f73] transition hover:bg-red-50 hover:text-red-600"
                        title="Delete flashcard"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onReviewCard(card.id, false)}
                        className="inline-flex items-center gap-1 rounded-xl border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800 transition hover:bg-amber-100"
                      >
                        <RotateCcw className="h-3 w-3" /> Reset
                      </button>
                      <button
                        type="button"
                        onClick={() => onReviewCard(card.id, true)}
                        className="inline-flex items-center gap-1 rounded-xl border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100"
                      >
                        <CheckCircle2 className="h-3 w-3" /> Got It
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
