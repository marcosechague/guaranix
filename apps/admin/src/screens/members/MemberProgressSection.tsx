import {
  formatProgressValue,
  formatShortDate,
  progressScore,
  summarizeProgress,
  t,
} from '@guaranix/shared';
import {
  Button,
  Eyebrow,
  ProgressChart,
  ProgressEntrySheet,
  ProgressExerciseRow,
  ProgressHistoryList,
  Skeleton,
  useToast,
} from '@guaranix/ui';
import {
  errorText,
  LoadError,
  useBoxClock,
  useDeleteProgressEntry,
  useLogProgress,
  useProgressEntries,
  useProgressExercises,
  usePrograms,
} from '@guaranix/ui/data';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { canCoach } from '../../lib/roles';

export interface MemberProgressSectionProps {
  memberId: string;
  memberName: string;
}

/**
 * The member's exercise progress for staff (decision 0020): best per exercise,
 * a tap shows the history; coaches log a test or fix a typo.
 */
export function MemberProgressSection({ memberId, memberName }: MemberProgressSectionProps) {
  const { role, today } = useBoxClock();
  const owner = { memberId };
  const exercises = useProgressExercises();
  const entries = useProgressEntries(owner);
  const programs = usePrograms();
  const logProgress = useLogProgress(owner);
  const deleteEntry = useDeleteProgressEntry(owner);
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [sheetKey, setSheetKey] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  const coach = canCoach(role);
  const available = exercises.data ?? [];

  const summaries = summarizeProgress(available, entries.data ?? []).filter(
    (summary) => summary.history.length > 0,
  );
  const programName = (programId: string | null) =>
    programs.data?.find((program) => program.id === programId)?.name ?? t('progress.general');

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <Eyebrow>{t('admin.members.progress')}</Eyebrow>
        {coach && available.length > 0 ? (
          <Button
            variant="secondary"
            onClick={() => {
              setSheetKey((key) => key + 1);
              setOpen(true);
            }}
          >
            <Plus aria-hidden="true" size={18} />
            {t('admin.members.logProgress')}
          </Button>
        ) : null}
      </div>
      {exercises.isPending || entries.isPending ? (
        <Skeleton className="h-24 rounded-xl" />
      ) : entries.isError ? (
        <LoadError error={entries.error} onRetry={() => void entries.refetch()} />
      ) : summaries.length === 0 ? (
        <p className="text-sm text-text-secondary">{t('admin.members.noProgress')}</p>
      ) : (
        <ul className="flex flex-col gap-2">
          {summaries.map(({ exercise, history, best, latest }) => (
            <li key={exercise.id} className="flex flex-col gap-2">
              <ProgressExerciseRow
                exercise={exercise}
                best={best}
                latest={latest}
                onSelect={() => setExpanded(expanded === exercise.id ? null : exercise.id)}
              />
              {expanded === exercise.id ? (
                <div className="flex flex-col gap-3 pl-2">
                  <ProgressChart
                    className="max-w-lg"
                    label={t('progress.chartLabel', { exercise: exercise.name })}
                    points={history.flatMap((entry) => {
                      const score = progressScore(exercise.measure, entry);
                      return score === null
                        ? []
                        : [
                            {
                              score,
                              dateLabel: formatShortDate(entry.performedOn),
                              valueLabel: formatProgressValue(exercise, entry),
                            },
                          ];
                    })}
                  />
                  <ProgressHistoryList
                    exercise={exercise}
                    entries={[...history].reverse()}
                    bestId={best?.id}
                    canDelete={() => coach}
                    deleting={deleteEntry.isPending}
                    onDelete={(entry) =>
                      deleteEntry.mutate(entry.id, {
                        onSuccess: () => toast.show(t('progress.deleted')),
                        onError: (error) => toast.show(errorText(error), 'error'),
                      })
                    }
                  />
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {coach ? (
        <ProgressEntrySheet
          key={sheetKey}
          open={open}
          onOpenChange={setOpen}
          title={t('progress.logFor', { name: memberName })}
          exercises={available}
          programName={programName}
          today={today}
          pending={logProgress.isPending}
          onSubmit={(input) =>
            logProgress.mutate(input, {
              onSuccess: ({ isPersonalRecord }) => {
                setOpen(false);
                toast.show(isPersonalRecord ? t('progress.newRecord') : t('progress.saved'));
              },
              onError: (error) => toast.show(errorText(error), 'error'),
            })
          }
        />
      ) : null}
    </section>
  );
}
