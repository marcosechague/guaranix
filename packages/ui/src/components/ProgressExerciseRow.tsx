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
          {latest
            ? `${t('progress.latest')}: ${formatShortDate(latest.performedOn)}`
            : t('progress.noEntries')}
          {badge}
        </>
      }
      value={best ? formatProgressValue(exercise, best) : undefined}
      onSelect={onSelect}
    />
  );
}
