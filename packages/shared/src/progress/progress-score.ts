import type { ProgressMeasure } from '../domain/enums';

export interface ProgressValues {
  loadGrams: number | null;
  reps: number | null;
  seconds: number | null;
  level: number | null;
}

/** Past this many reps the estimate stops being useful, so it is capped. */
const MAX_REPS_FOR_ESTIMATE = 12;

/**
 * Epley's estimated one-rep max, so 80 kg × 5 and 85 kg × 3 compare on one
 * number. A single is its own max.
 */
export function estimatedOneRepMaxGrams(loadGrams: number, reps: number): number {
  if (reps <= 1) return loadGrams;
  const counted = Math.min(reps, MAX_REPS_FOR_ESTIMATE);
  return Math.round(loadGrams * (1 + counted / 30));
}

/** A higher level always wins; within a level, the longer hold or more reps. */
const LEVEL_WEIGHT = 1_000_000;

/**
 * One number per entry where higher is better, so every measure compares the
 * same way. Null when the entry lacks the value its measure needs.
 */
export function progressScore(measure: ProgressMeasure, values: ProgressValues): number | null {
  switch (measure) {
    case 'load':
      return values.loadGrams === null
        ? null
        : estimatedOneRepMaxGrams(values.loadGrams, values.reps ?? 1);
    case 'reps':
      return values.reps;
    case 'duration':
      return values.seconds;
    case 'time':
      return values.seconds === null ? null : -values.seconds;
    case 'level':
      return values.level === null
        ? null
        : values.level * LEVEL_WEIGHT + (values.seconds ?? values.reps ?? 0);
  }
}

/** The best of a list of entries for one exercise, or undefined if none counts. */
export function bestProgressEntry<Entry extends ProgressValues>(
  measure: ProgressMeasure,
  entries: readonly Entry[],
): Entry | undefined {
  let best: Entry | undefined;
  let bestScore = -Infinity;
  for (const entry of entries) {
    const score = progressScore(measure, entry);
    if (score !== null && score > bestScore) {
      best = entry;
      bestScore = score;
    }
  }
  return best;
}

/** Whether `candidate` beats every earlier entry; the first entry is not a record. */
export function isProgressRecord(
  measure: ProgressMeasure,
  candidate: ProgressValues,
  earlier: readonly ProgressValues[],
): boolean {
  const score = progressScore(measure, candidate);
  if (score === null || earlier.length === 0) return false;
  return earlier.every((entry) => {
    const other = progressScore(measure, entry);
    return other === null || score > other;
  });
}
