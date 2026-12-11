import {
  estimatedOneRepMaxGrams,
  formatKilograms,
  formatProgressValue,
  formatShortDate,
  progressScore,
  summarizeProgress,
  t,
} from '@guaranix/shared';
import type { ProgressEntry, ProgressExercise } from '@guaranix/shared/api';
import {
  Button,
  Card,
  EmptyState,
  Eyebrow,
  Page,
  PageHeader,
  ProgressChart,
  ProgressHistoryList,
  Skeleton,
  StatTile,
  useToast,
} from '@guaranix/ui';
import {
  errorText,
  LoadError,
  useDeleteProgressEntry,
  useProgressEntries,
  useProgressExercises,
} from '@guaranix/ui/data';
import { ArrowLeft } from 'lucide-react';
import { Link, useParams } from 'react-router';
import { ProgressLogger } from './ProgressLogger';

/** One exercise: best and latest mark, how it went over time, and every attempt. */
export function ExerciseProgressScreen() {
  const { exerciseId = '' } = useParams();
  const exercises = useProgressExercises();
  const entries = useProgressEntries('me');
  const exercise = exercises.data?.find((candidate) => candidate.id === exerciseId);

  return (
    <Page layout="mobile">
      <Button asChild variant="ghost" className="self-start">
        <Link to="/progreso">
          <ArrowLeft aria-hidden="true" size={18} />
          {t('member.progress.back')}
        </Link>
      </Button>
      {exercises.isPending || entries.isPending ? (
        <Skeleton className="h-64 rounded-xl" />
      ) : exercises.isError ? (
        <LoadError error={exercises.error} onRetry={() => void exercises.refetch()} />
      ) : entries.isError ? (
        <LoadError error={entries.error} onRetry={() => void entries.refetch()} />
      ) : !exercise ? (
        <EmptyState
          framed
          title={t('member.progress.exerciseNotFound')}
          description={t('member.progress.exerciseNotFoundBody')}
        />
      ) : (
        <ExerciseDetail exercise={exercise} entries={entries.data} />
      )}
    </Page>
  );
}

function ExerciseDetail({
  exercise,
  entries,
}: {
  exercise: ProgressExercise;
  entries: readonly ProgressEntry[];
}) {
  const [summary] = summarizeProgress([exercise], entries);
  const history = summary?.history ?? [];
  const best = summary?.best;
  const latest = summary?.latest;
  const deleteEntry = useDeleteProgressEntry('me');
  // Level names are words, not numbers, so they wrap instead of overflowing.
  const valueSize = exercise.measure === 'level' ? 'sm' : 'md';
  const toast = useToast();
  const points = history.flatMap((entry) => {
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
  });

  return (
    <>
      <PageHeader
        size="large"
        title={exercise.name}
        subtitle={t(`progress.measure.${exercise.measure}`)}
        actions={<ProgressLogger exerciseId={exercise.id} />}
      />
      {history.length === 0 ? (
        <EmptyState
          framed
          title={t('member.progress.firstEntryTitle')}
          description={t('member.progress.firstEntryBody')}
        />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 md:gap-3">
            {best ? (
              <StatTile
                labelFirst
                size={valueSize}
                label={t('progress.best')}
                value={formatProgressValue(exercise, best)}
                hint={formatShortDate(best.performedOn)}
              />
            ) : null}
            {latest ? (
              <StatTile
                labelFirst
                size={valueSize}
                label={t('progress.latest')}
                value={formatProgressValue(exercise, latest)}
                hint={formatShortDate(latest.performedOn)}
              />
            ) : null}
            {exercise.measure === 'load' && best?.loadGrams ? (
              <StatTile
                labelFirst
                size="md"
                label={t('member.progress.estimatedMax')}
                value={formatKilograms(estimatedOneRepMaxGrams(best.loadGrams, best.reps ?? 1))}
                hint={t('member.progress.estimatedMaxHint')}
              />
            ) : null}
          </div>
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <Card spacing="compact">
              <Eyebrow>{t('progress.chartTitle')}</Eyebrow>
              {points.length >= 2 ? (
                <ProgressChart
                  points={points}
                  label={t('progress.chartLabel', { exercise: exercise.name })}
                />
              ) : (
                <p className="text-sm text-text-secondary">{t('progress.chartEmpty')}</p>
              )}
            </Card>
            <section className="flex flex-col gap-2.5" aria-labelledby="progress-history">
              <h2 id="progress-history" className="font-display text-lg font-bold">
                {t('progress.history')}
              </h2>
              <ProgressHistoryList
                exercise={exercise}
                entries={[...history].reverse()}
                bestId={best?.id}
                canDelete={(entry) => entry.loggedByUserId === null}
                deleting={deleteEntry.isPending}
                onDelete={(entry) =>
                  deleteEntry.mutate(entry.id, {
                    onSuccess: () => toast.show(t('progress.deleted')),
                    onError: (error) => toast.show(errorText(error), 'error'),
                  })
                }
              />
            </section>
          </div>
        </>
      )}
    </>
  );
}
