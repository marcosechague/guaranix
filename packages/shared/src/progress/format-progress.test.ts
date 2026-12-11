import { describe, expect, it } from 'vitest';
import { EMPTY_PROGRESS_TEXT, formatProgressValue, parseProgressText } from './format-progress';
import { groupByProgram, summarizeProgress } from './progress-summary';

const none = { loadGrams: null, reps: null, seconds: null, level: null };

describe('formatProgressValue', () => {
  it('writes each measure the way a coach would say it', () => {
    const plain = { levels: [] };
    expect(
      formatProgressValue({ measure: 'load', ...plain }, { ...none, loadGrams: 72_500, reps: 5 }),
    ).toBe('72,5 kg × 5');
    expect(
      formatProgressValue({ measure: 'load', ...plain }, { ...none, loadGrams: 100_000, reps: 1 }),
    ).toBe('100 kg');
    expect(formatProgressValue({ measure: 'reps', ...plain }, { ...none, reps: 12 })).toBe(
      '12 reps',
    );
    expect(formatProgressValue({ measure: 'duration', ...plain }, { ...none, seconds: 28 })).toBe(
      '28 s',
    );
    expect(formatProgressValue({ measure: 'time', ...plain }, { ...none, seconds: 845 })).toBe(
      '14:05',
    );
    expect(
      formatProgressValue(
        { measure: 'level', levels: ['Recogido', 'Straddle'] },
        { ...none, level: 1, seconds: 8 },
      ),
    ).toBe('Straddle · 8 s');
  });
});

describe('parseProgressText', () => {
  it('reads a lift and defaults the reps to a single', () => {
    expect(parseProgressText('load', { ...EMPTY_PROGRESS_TEXT, load: '62,5' })).toEqual({
      ok: true,
      values: { ...none, loadGrams: 62_500, reps: 1 },
    });
  });

  it('reads holds as seconds and timed tests as minutes', () => {
    const hold = parseProgressText('duration', { ...EMPTY_PROGRESS_TEXT, seconds: '45' });
    expect(hold).toEqual({ ok: true, values: { ...none, seconds: 45 } });
    const run = parseProgressText('time', { ...EMPTY_PROGRESS_TEXT, seconds: '14:05' });
    expect(run).toEqual({ ok: true, values: { ...none, seconds: 845 } });
  });

  it('points at the field to fix', () => {
    expect(parseProgressText('reps', { ...EMPTY_PROGRESS_TEXT, reps: 'diez' })).toEqual({
      ok: false,
      field: 'reps',
    });
    expect(parseProgressText('level', EMPTY_PROGRESS_TEXT)).toEqual({ ok: false, field: 'level' });
  });
});

describe('summarizeProgress', () => {
  it('puts exercises with history first and charts oldest to newest', () => {
    const exercises = [
      { id: 'a', programId: 'cal', measure: 'reps' as const },
      { id: 'b', programId: null, measure: 'reps' as const },
    ];
    const entries = [
      { ...none, exerciseId: 'b', reps: 9, performedOn: '2026-12-10' },
      { ...none, exerciseId: 'b', reps: 11, performedOn: '2026-12-01' },
    ];
    const [first, second] = summarizeProgress(exercises, entries);
    expect(first?.exercise.id).toBe('b');
    expect(first?.history.map((entry) => entry.reps)).toEqual([11, 9]);
    expect(first?.best?.reps).toBe(11);
    expect(first?.latest?.reps).toBe(9);
    expect(second?.best).toBeUndefined();
    const groups = groupByProgram(summarizeProgress(exercises, entries), ['cal']);
    expect(groups.map((group) => group.programId)).toEqual(['cal', null]);
  });
});
