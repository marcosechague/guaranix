import { formatProgressValue, formatShortDate, t } from '@guaranix/shared';
import type { ProgressEntry, ProgressExercise } from '@guaranix/shared/api';
import { TrendingUp } from 'lucide-react';
import type { ReactNode } from 'react';
import { MarkRow } from './MarkRow';

export interface ProgressExerciseRowProps {
  exercise: ProgressExercise;
  best: ProgressEntry | undefined;
  latest: ProgressEntry | undefined;
  /** Optional tag next to the date ("Este mes"). */
  badge?: ReactNode;
  onSelect?: (() => void) | undefined;
}

/**
 * A level name ("Recogido avanzado · 12 s") doesn't fit where a number goes, so
 * progressions show "Nivel 2/5" big and the level's name in the line below.
 */
function headline(exercise: ProgressExercise, best: ProgressEntry): string {
  if (exercise.measure !== 'level' || best.level === null)
    return formatProgressValue(exercise, best);
  return t('progress.levelOf', { number: best.level + 1, total: exercise.levels.length });
}

/** One exercise with its best mark, for the member's Progreso and the staff's member sheet. */
export function ProgressExerciseRow({
  exercise,
  best,
  latest,
  badge,
  onSelect,
}: ProgressExerciseRowProps) {
  return (
    <MarkRow
      icon={TrendingUp}
      title={exercise.name}
      meta={
        <>
          {exercise.measure === 'level' && best
            ? formatProgressValue(exercise, best)
            : latest
              ? `${t('progress.latest')}: ${formatShortDate(latest.performedOn)}`
              : t('progress.noEntries')}
          {badge}
        </>
      }
      value={best ? headline(exercise, best) : undefined}
      onSelect={onSelect}
    />
  );
}
