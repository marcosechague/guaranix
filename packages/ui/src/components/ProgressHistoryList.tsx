import { formatProgressValue, formatShortDate, t } from '@guaranix/shared';
import type { ProgressEntry, ProgressExercise } from '@guaranix/shared/api';
import { Trash2 } from 'lucide-react';
import { Badge } from './Badge';
import { DividedList } from './DividedList';
import { IconButton } from './IconButton';
import { MarkMeta } from './MarkRow';

export interface ProgressHistoryListProps {
  exercise: ProgressExercise;
  /** Newest first. */
  entries: readonly ProgressEntry[];
  bestId: string | undefined;
  canDelete?: ((entry: ProgressEntry) => boolean) | undefined;
  onDelete?: ((entry: ProgressEntry) => void) | undefined;
  deleting?: boolean;
}

/** Every attempt of one exercise; it is also the table view of the chart. */
export function ProgressHistoryList({
  exercise,
  entries,
  bestId,
  canDelete,
  onDelete,
  deleting = false,
}: ProgressHistoryListProps) {
  return (
    <DividedList>
      {entries.map((entry) => (
        <li key={entry.id} className="flex items-center gap-3 px-4 py-3">
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="font-semibold tabular-nums">
              {formatProgressValue(exercise, entry)}
            </span>
            <MarkMeta>
              {formatShortDate(entry.performedOn)}
              {entry.id === bestId ? (
                <Badge tone="accent" className="px-2 py-0.5 text-tiny">
                  {t('progress.best')}
                </Badge>
              ) : null}
              {entry.loggedByUserId ? (
                <Badge tone="outline" className="px-2 py-0.5 text-tiny">
                  {t('progress.byCoach')}
                </Badge>
              ) : null}
            </MarkMeta>
            {entry.notes ? (
              <span className="text-sm text-text-secondary">{entry.notes}</span>
            ) : null}
          </span>
          {onDelete && canDelete?.(entry) ? (
            <IconButton
              label={t('progress.deleteLabel', { date: formatShortDate(entry.performedOn) })}
              onClick={() => onDelete(entry)}
              disabled={deleting}
            >
              <Trash2 aria-hidden="true" size={18} />
            </IconButton>
          ) : null}
        </li>
      ))}
    </DividedList>
  );
}
