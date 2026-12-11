import { describe, expect, it } from 'vitest';
import {
  bestProgressEntry,
  estimatedOneRepMaxGrams,
  isProgressRecord,
  progressScore,
  type ProgressValues,
} from './progress-score';
import { suggestedExercisesFor } from './suggested-exercises';

const entry = (values: Partial<ProgressValues>): ProgressValues => ({
  loadGrams: null,
  reps: null,
  seconds: null,
  level: null,
  ...values,
});

describe('estimatedOneRepMaxGrams', () => {
  it('keeps a single as is and estimates higher reps with Epley', () => {
    expect(estimatedOneRepMaxGrams(100_000, 1)).toBe(100_000);
    expect(estimatedOneRepMaxGrams(80_000, 5)).toBe(93_333);
  });

  it('caps the reps counted so a set of 50 does not look like a max', () => {
    expect(estimatedOneRepMaxGrams(20_000, 50)).toBe(estimatedOneRepMaxGrams(20_000, 12));
  });
});

describe('progressScore', () => {
  it('compares heavier sets on the estimated max', () => {
    const fiveAtEighty = progressScore('load', entry({ loadGrams: 80_000, reps: 5 }));
    const threeAtEightyFive = progressScore('load', entry({ loadGrams: 85_000, reps: 3 }));
    expect(threeAtEightyFive).toBeGreaterThan(fiveAtEighty ?? 0);
  });

  it('treats a faster time as better', () => {
    const slow = progressScore('time', entry({ seconds: 900 })) ?? 0;
    const fast = progressScore('time', entry({ seconds: 840 })) ?? 0;
    expect(fast).toBeGreaterThan(slow);
  });

  it('ranks a higher level above any hold at a lower one', () => {
    const longTuck = progressScore('level', entry({ level: 0, seconds: 60 })) ?? 0;
    const shortStraddle = progressScore('level', entry({ level: 3, seconds: 2 })) ?? 0;
    expect(shortStraddle).toBeGreaterThan(longTuck);
  });

  it('is null when the value the measure needs is missing', () => {
    expect(progressScore('reps', entry({ seconds: 30 }))).toBeNull();
  });
});

describe('bestProgressEntry and isProgressRecord', () => {
  const pullUps = [entry({ reps: 8 }), entry({ reps: 12 }), entry({ reps: 10 })];

  it('finds the best entry', () => {
    expect(bestProgressEntry('reps', pullUps)?.reps).toBe(12);
  });

  it('flags only a strict improvement, and never the first entry', () => {
    expect(isProgressRecord('reps', entry({ reps: 13 }), pullUps)).toBe(true);
    expect(isProgressRecord('reps', entry({ reps: 12 }), pullUps)).toBe(false);
    expect(isProgressRecord('reps', entry({ reps: 5 }), [])).toBe(false);
  });
});

describe('suggestedExercisesFor', () => {
  it('matches groups to class types by name, ignoring accents and case', () => {
    const suggested = suggestedExercisesFor([
      { id: 'cal', name: 'CALISTENIA' },
      { id: 'box', name: 'Boxeo' },
    ]);
    expect(suggested.find((exercise) => exercise.name === 'Front lever')?.programId).toBe('cal');
    expect(suggested.find((exercise) => exercise.name === 'Rounds en bolsa')?.programId).toBe(
      'box',
    );
    expect(suggested.some((exercise) => exercise.name === 'Sentadilla')).toBe(false);
  });

  it('falls back to every exercise without a discipline when nothing matches', () => {
    const suggested = suggestedExercisesFor([{ id: 'p', name: 'Pilates' }]);
    expect(suggested.length).toBeGreaterThan(10);
    expect(suggested.every((exercise) => exercise.programId === null)).toBe(true);
  });
});
