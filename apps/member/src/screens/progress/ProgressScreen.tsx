import { t } from '@guaranix/shared';
import { Button, EmptyState, Page, PageHeader, Skeleton } from '@guaranix/ui';
import {
  LoadError,
  useBoxClock,
  useProgressEntries,
  useProgressExercises,
  usePrograms,
} from '@guaranix/ui/data';
import { Link } from 'react-router';
import { useMovements, useMyRecords } from '../../api/queries';
import { ExerciseProgressSection } from './ExerciseProgressSection';
import { ProgressLogger } from './ProgressLogger';
import { WodRecordsList } from './WodRecordsList';

function ListSkeleton() {
  return (
    <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 md:gap-3">
      {[0, 1, 2, 3].map((index) => (
        <Skeleton key={index} className="h-20 rounded-xl" />
      ))}
    </div>
  );
}

/** Exercise progress (gyms) and WOD marks (CrossFit), each shown while the box uses it. */
export function ProgressScreen() {
  const { today, workoutsEnabled, progressEnabled } = useBoxClock();
  const showExercises = progressEnabled === true;
  const showWodRecords = workoutsEnabled !== false;
  const month = today.slice(0, 7);

  return (
    <Page layout="mobile">
      <PageHeader
        size="large"
        title={t('member.progress.title')}
        subtitle={
          showExercises ? t('member.progress.subtitleExercises') : t('member.progress.subtitle')
        }
        actions={showExercises ? <ProgressLogger /> : undefined}
      />
      {showExercises ? (
        <section className="flex flex-col gap-3" aria-labelledby="progress-exercises">
          {/* With a single section the page title already names it. */}
          <h2
            id="progress-exercises"
            className={showWodRecords ? 'font-display text-lg font-bold' : 'sr-only'}
          >
            {t('member.progress.exercisesTitle')}
          </h2>
          <ExercisesBlock month={month} />
        </section>
      ) : null}
      {showWodRecords ? (
        <section className="flex flex-col gap-3" aria-labelledby="progress-wod">
          <h2
            id="progress-wod"
            className={showExercises ? 'font-display text-lg font-bold' : 'sr-only'}
          >
            {t('member.progress.wodRecordsTitle')}
          </h2>
          <WodRecordsBlock month={month} />
        </section>
      ) : null}
    </Page>
  );
}

function ExercisesBlock({ month }: { month: string }) {
  const exercises = useProgressExercises();
  const entries = useProgressEntries('me');
  const programs = usePrograms();
  if (exercises.isPending || entries.isPending) return <ListSkeleton />;
  if (exercises.isError) {
    return <LoadError error={exercises.error} onRetry={() => void exercises.refetch()} />;
  }
  if (entries.isError) {
    return <LoadError error={entries.error} onRetry={() => void entries.refetch()} />;
  }
  return (
    <ExerciseProgressSection
      exercises={exercises.data}
      entries={entries.data}
      programs={programs.data ?? []}
      month={month}
    />
  );
}

function WodRecordsBlock({ month }: { month: string }) {
  const records = useMyRecords();
  const movements = useMovements();
  const movementName = (movementId: string) =>
    movements.data?.find((movement) => movement.id === movementId)?.name ?? '';
  if (records.isPending) return <ListSkeleton />;
  if (records.isError) {
    return <LoadError error={records.error} onRetry={() => void records.refetch()} />;
  }
  if (records.data.length === 0) {
    return (
      <EmptyState
        framed
        title={t('member.progress.emptyTitle')}
        description={t('member.progress.emptyBody')}
        action={
          <Button asChild>
            <Link to="/wod">{t('member.progress.seeWod')}</Link>
          </Button>
        }
      />
    );
  }
  return <WodRecordsList records={records.data} movementName={movementName} month={month} />;
}
