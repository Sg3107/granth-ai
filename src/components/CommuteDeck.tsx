"use client";

import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Headphones,
  Play,
  RotateCcw,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import { speakTextWithBulbul, stopAllAudio } from "@/lib/audio";
import { formatIntervalLabel } from "@/lib/sm2";
import type { Flashcard, LanguageCode, TelemetryEntry } from "@/lib/types";

interface CommuteDeckProps {
  cards: Flashcard[];
  preferredLanguage: LanguageCode;
  onReviewCard: (cardId: string, remembered: boolean) => void;
  onDeleteCard: (cardId: string) => void;
  onTelemetry: (entry: TelemetryEntry) => void;
}

export function CommuteDeck({
  cards,
  preferredLanguage,
  onReviewCard,
  onDeleteCard,
  onTelemetry,
}: CommuteDeckProps) {
  const [commutePlaying, setCommutePlaying] = useState(false);
  const [activeCardId, setActiveCardId] = useState<string | null>(null);
  const [phaseLabel, setPhaseLabel] = useState<string>("");
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const abortRef = useRef(false);

  const dueCards = cards.filter((c) => c.nextReviewAt <= Date.now());
  const deckToPlay = dueCards.length > 0 ? dueCards : cards;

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

    for (const card of deckToPlay) {
      if (abortRef.current) break;
      setActiveCardId(card.id);
      setPhaseLabel("Reading Question via Bulbul v4 Flash...");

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

      // 3-second mental recall pause
      for (let s = 3; s >= 1; s--) {
        if (abortRef.current) break;
        setPhaseLabel(`Think of your answer... (${s}s)`);
        await new Promise((r) => setTimeout(r, 1000));
      }
      if (abortRef.current) break;

      setRevealedIds((prev) => ({ ...prev, [card.id]: true }));
      setPhaseLabel("Reading Answer & Memory Hook...");
      try {
        await speakTextWithBulbul({
          text: `Answer: ${card.back}. Memory hook: ${card.memoryHook}`,
          targetLanguageCode: preferredLanguage,
          onTelemetry,
        });
      } catch {
        // continue
      }

      if (abortRef.current) break;
      await new Promise((r) => setTimeout(r, 900));
    }

    setCommutePlaying(false);
    setActiveCardId(null);
    setPhaseLabel("");
  };

  const playSingleCard = async (card: Flashcard) => {
    stopCommuteLoop();
    setActiveCardId(card.id);
    setPhaseLabel("Playing card...");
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

  return (
    <section className="rounded-2xl border border-[#e6dfd5] bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#eee7dd] pb-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#fff1ea] text-[#d95d24]">
            <Headphones className="h-5 w-5" />
          </div>
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-[#8a7f73]">
              Step 3 · Bulbul v4 Flash Hands-Free Revision
            </p>
            <h2 className="font-serif text-xl font-semibold text-[#1a1715]">
              Commute Audio Flashcard Deck ({dueCards.length} due · {cards.length} total)
            </h2>
          </div>
        </div>

        <button
          type="button"
          disabled={deckToPlay.length === 0}
          onClick={() => (commutePlaying ? stopCommuteLoop() : void startCommuteLoop())}
          className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold text-white transition ${
            commutePlaying ? "bg-red-600 hover:bg-red-700" : "bg-[#d95d24] hover:bg-[#bf4e1a]"
          } disabled:opacity-50`}
        >
          {commutePlaying ? (
            <>
              <Square className="h-3.5 w-3.5 fill-current" /> Stop Commute Mode
            </>
          ) : (
            <>
              <Play className="h-3.5 w-3.5 fill-current" /> Start Hands-Free Commute Loop
            </>
          )}
        </button>
      </div>

      {phaseLabel && (
        <div className="mt-4 flex items-center justify-between rounded-xl border border-[#f5d5c6] bg-[#fff7f3] px-4 py-2.5 text-xs font-medium text-[#b44413]">
          <span>{phaseLabel}</span>
          <span className="font-mono">bulbul:v4-flash · {preferredLanguage}</span>
        </div>
      )}

      {cards.length === 0 ? (
        <div className="py-12 text-center text-sm text-[#7a7167]">
          Complete a spoken recall session first to auto-generate Prism-scheduled flashcards.
        </div>
      ) : (
        <div className="mt-5 grid gap-4 md:grid-cols-2">
          {cards.map((card) => {
            const isDue = card.nextReviewAt <= Date.now();
            const isActive = activeCardId === card.id;
            const isRevealed = Boolean(revealedIds[card.id]);

            return (
              <div
                key={card.id}
                className={`flex flex-col justify-between rounded-2xl border p-4 transition ${
                  isActive
                    ? "border-[#d95d24] bg-[#fff9f5] ring-2 ring-[#fde2d4]"
                    : "border-[#e6dfd5] bg-[#fcfaf7]"
                }`}
              >
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-[#8a7f73]">
                      {card.chapterTitle}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          isDue
                            ? "bg-amber-100 text-amber-800"
                            : "bg-emerald-100 text-emerald-800"
                        }`}
                      >
                        <Clock className="h-3 w-3" />
                        {isDue ? "Due Now" : formatIntervalLabel(card.intervalDays)}
                      </span>
                      <span className="rounded-full bg-white px-2 py-0.5 font-mono text-[11px] text-[#5c534a] border border-[#e6dfd5]">
                        {Math.round(card.lastMasteryProb * 100)}%
                      </span>
                    </div>
                  </div>

                  <p className="font-serif text-base font-semibold text-[#1a1715]">{card.front}</p>

                  {isRevealed ? (
                    <div className="mt-3 rounded-xl border border-[#e6dfd5] bg-white p-3 text-xs leading-relaxed text-[#2d2824]">
                      <p>{card.back}</p>
                      <p className="mt-1.5 font-medium text-[#d95d24]">
                        Hook: {card.memoryHook}
                      </p>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setRevealedIds((p) => ({ ...p, [card.id]: true }))}
                      className="mt-3 text-xs font-semibold text-[#d95d24] hover:underline"
                    >
                      Reveal Answer & Memory Hook
                    </button>
                  )}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#eee7dd] pt-3">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void playSingleCard(card)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[#dfd7cb] bg-white px-2.5 py-1 text-xs font-medium text-[#1a1715] hover:border-[#d95d24]"
                    >
                      <Volume2 className="h-3.5 w-3.5 text-[#d95d24]" />
                      Play
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteCard(card.id)}
                      className="inline-flex items-center rounded-lg border border-transparent p-1.5 text-[#8a7f73] hover:bg-red-50 hover:text-red-600"
                      title="Delete flashcard"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => onReviewCard(card.id, false)}
                      className="inline-flex items-center gap-1 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-medium text-amber-800 hover:bg-amber-100"
                    >
                      <RotateCcw className="h-3 w-3" /> Reset
                    </button>
                    <button
                      type="button"
                      onClick={() => onReviewCard(card.id, true)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-800 hover:bg-emerald-100"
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
    </section>
  );
}
