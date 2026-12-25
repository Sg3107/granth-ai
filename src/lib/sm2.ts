import type { Flashcard, MasteryStatus, PrismAssessment } from "./types";

/**
 * Maps Sarvam Prism calibrated probabilities and accuracy into SM-2 quality (0-5)
 * and schedules the next spaced-repetition interval.
 */
export function computeSm2FromPrism(
  prism: PrismAssessment,
  previous?: Pick<Flashcard, "easeFactor" | "intervalDays" | "repetitions">
): {
  easeFactor: number;
  intervalDays: number;
  repetitions: number;
  nextReviewAt: number;
  quality: number;
} {
  const prevEase = previous?.easeFactor ?? 2.5;
  const prevInterval = previous?.intervalDays ?? 0;
  const prevReps = previous?.repetitions ?? 0;

  // Convert calibrated probability [0..1] + clarity into SM-2 quality [0..5]
  const prob = prism.overallProbability;
  let quality = 2;
  if (prob >= 0.85 && prism.accuracyScore >= 4) quality = 5;
  else if (prob >= 0.72) quality = 4;
  else if (prob >= 0.55) quality = 3;
  else if (prob >= 0.35) quality = 2;
  else quality = 1;

  let repetitions = prevReps;
  let intervalDays = prevInterval;

  if (quality < 3) {
    repetitions = 0;
    intervalDays = 1;
  } else {
    if (repetitions === 0) intervalDays = 1;
    else if (repetitions === 1) intervalDays = 3;
    else intervalDays = Math.round(prevInterval * prevEase);
    repetitions += 1;
  }

  const easeFactor = Math.max(
    1.3,
    Number((prevEase + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02))).toFixed(2))
  );

  const nextReviewAt = Date.now() + intervalDays * 24 * 60 * 60 * 1000;
  return { easeFactor, intervalDays, repetitions, nextReviewAt, quality };
}

export function deriveMasteryStatus(overallProb: number): MasteryStatus {
  if (overallProb >= 0.75) return "Mastered";
  if (overallProb >= 0.45) return "Needs Review";
  return "Missed Key Concept";
}

export function formatIntervalLabel(days: number): string {
  if (days <= 1) return "Tomorrow";
  return `In ${days} days`;
}
