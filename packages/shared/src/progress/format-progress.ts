import type { ProgressMeasure } from '../domain/enums';
import { formatDuration, formatKilograms, kilogramsToGrams, parseDuration } from '../format/scores';
import { t } from '../i18n';
import type { ProgressValues } from './progress-score';

interface ExerciseShape {
  measure: ProgressMeasure;
  levels: readonly string[];
}

/** Holds read better in seconds ("28 s") until they pass a minute ("1:15"). */
export function formatHold(seconds: number): string {
  return seconds < 60 ? t('progress.seconds', { seconds }) : formatDuration(seconds);
}

/** The headline of an entry: "72,5 kg × 5", "12 reps", "28 s", "Straddle · 8 s". */
export function formatProgressValue(exercise: ExerciseShape, values: ProgressValues): string {
  switch (exercise.measure) {
    case 'load':
      if (values.loadGrams === null) return '—';
      return values.reps && values.reps > 1
        ? t('progress.loadTimesReps', {
            load: formatKilograms(values.loadGrams),
            reps: values.reps,
          })
        : formatKilograms(values.loadGrams);
    case 'reps':
      return values.reps === null ? '—' : t('progress.reps', { reps: values.reps });
    case 'duration':
      return values.seconds === null ? '—' : formatHold(values.seconds);
    case 'time':
      return values.seconds === null ? '—' : formatDuration(values.seconds);
    case 'level': {
      const level = values.level === null ? '—' : (exercise.levels[values.level] ?? '—');
      if (values.seconds !== null) return `${level} · ${formatHold(values.seconds)}`;
      if (values.reps !== null) return `${level} · ${t('progress.reps', { reps: values.reps })}`;
      return level;
    }
  }
}

/** What the member types, as text, before it becomes an entry. */
export interface ProgressText {
  load: string;
  reps: string;
  seconds: string;
  level: string;
}

export const EMPTY_PROGRESS_TEXT: ProgressText = { load: '', reps: '', seconds: '', level: '' };

export type ProgressParse =
  { ok: true; values: ProgressValues } | { ok: false; field: keyof ProgressText };

function wholeNumber(text: string): number | null {
  const trimmed = text.trim();
  return /^\d+$/.test(trimmed) && Number(trimmed) > 0 ? Number(trimmed) : null;
}

/** A hold typed as plain seconds ("30") or as minutes and seconds ("1:30"). */
export function parseHold(text: string): number | null {
  return text.includes(':') ? parseDuration(text) : wholeNumber(text);
}

/** Turns the form's text into the values the measure needs; optional ones may stay empty. */
export function parseProgressText(measure: ProgressMeasure, text: ProgressText): ProgressParse {
  const empty: ProgressValues = { loadGrams: null, reps: null, seconds: null, level: null };
  switch (measure) {
    case 'load': {
      const loadGrams = kilogramsToGrams(text.load);
      if (loadGrams === null) return { ok: false, field: 'load' };
      const reps = text.reps.trim() === '' ? 1 : wholeNumber(text.reps);
      if (reps === null) return { ok: false, field: 'reps' };
      return { ok: true, values: { ...empty, loadGrams, reps } };
    }
    case 'reps': {
      const reps = wholeNumber(text.reps);
      return reps === null
        ? { ok: false, field: 'reps' }
        : { ok: true, values: { ...empty, reps } };
    }
    case 'duration': {
      const seconds = parseHold(text.seconds);
      return seconds === null
        ? { ok: false, field: 'seconds' }
        : { ok: true, values: { ...empty, seconds } };
    }
    case 'time': {
      const seconds = parseDuration(text.seconds);
      return seconds === null
        ? { ok: false, field: 'seconds' }
        : { ok: true, values: { ...empty, seconds } };
    }
    case 'level': {
      const level = /^\d+$/.test(text.level) ? Number(text.level) : null;
      if (level === null) return { ok: false, field: 'level' };
      if (text.seconds.trim() === '') return { ok: true, values: { ...empty, level } };
      const seconds = parseHold(text.seconds);
      return seconds === null
        ? { ok: false, field: 'seconds' }
        : { ok: true, values: { ...empty, level, seconds } };
    }
  }
}
