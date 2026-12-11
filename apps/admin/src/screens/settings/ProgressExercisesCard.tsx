import { t } from '@guaranix/shared';
import type { ProgressExercise } from '@guaranix/shared/api';
import {
  Button,
  Card,
  EditIconButton,
  EmptyState,
  IconButton,
  Skeleton,
  useToast,
} from '@guaranix/ui';
import { errorText, LoadError, useProgressExercises, usePrograms } from '@guaranix/ui/data';
import { Archive, Dumbbell, Plus } from 'lucide-react';
import { useState } from 'react';
import { useAddSuggestedExercises, useArchiveProgressExercise } from '../../api/progress-exercises';
import { ProgressExerciseFormSheet } from './ProgressExerciseFormSheet';

export interface ProgressExercisesCardProps {
  /** Coaches and managers edit the list; reception only sees it. */
  editable: boolean;
}

/** The exercises members follow (decision 0020), by class type. */
export function ProgressExercisesCard({ editable }: ProgressExercisesCardProps) {
  const exercises = useProgressExercises();
  const programs = usePrograms();
  const addSuggested = useAddSuggestedExercises();
  const archive = useArchiveProgressExercise();
  const toast = useToast();
  const [editing, setEditing] = useState<{ exercise: ProgressExercise | null; key: number }>();
  const activePrograms = (programs.data ?? []).filter((program) => program.isActive);
  const programName = (programId: string | null) =>
    programs.data?.find((program) => program.id === programId)?.name ?? t('progress.general');

  const suggest = () =>
    addSuggested.mutate(undefined, {
      onSuccess: (added) =>
        toast.show(t('admin.settings.progressExercises.addedSuggested', { count: added.length })),
      onError: (error) => toast.show(errorText(error), 'error'),
    });

  const list = exercises.data ?? [];
  return (
    <Card as="section">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h2 className="font-display text-lg font-bold">
            {t('admin.settings.progressExercises.title')}
          </h2>
          <p className="text-sm text-text-secondary">
            {editable
              ? t('admin.settings.progressExercises.hint')
              : t('admin.settings.progressExercises.readOnlyHint')}
          </p>
        </div>
        {editable && list.length > 0 ? (
          <Button
            variant="secondary"
            onClick={() => setEditing({ exercise: null, key: Date.now() })}
          >
            <Plus aria-hidden="true" size={18} />
            {t('admin.settings.progressExercises.add')}
          </Button>
        ) : null}
      </div>
      {exercises.isPending ? (
        <Skeleton className="h-32 rounded-md" />
      ) : exercises.isError ? (
        <LoadError error={exercises.error} onRetry={() => void exercises.refetch()} />
      ) : list.length === 0 ? (
        <EmptyState
          icon={Dumbbell}
          title={t('admin.settings.progressExercises.emptyTitle')}
          description={t('admin.settings.progressExercises.emptyBody')}
          action={
            editable ? (
              <div className="flex flex-wrap gap-2">
                <Button onClick={suggest} disabled={addSuggested.isPending}>
                  {t('admin.settings.progressExercises.addSuggested')}
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setEditing({ exercise: null, key: Date.now() })}
                >
                  {t('admin.settings.progressExercises.add')}
                </Button>
              </div>
            ) : undefined
          }
        />
      ) : (
        <ul className="grid gap-2 md:grid-cols-2 lg:grid-cols-3">
          {list.map((exercise) => (
            <li
              key={exercise.id}
              className="flex items-center gap-3 rounded-lg border border-border px-3 py-2"
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate font-semibold">{exercise.name}</span>
                <span className="truncate text-sm text-text-secondary">
                  {programName(exercise.programId)} · {t(`progress.measure.${exercise.measure}`)}
                </span>
              </span>
              {editable ? (
                <>
                  <EditIconButton
                    label={t('admin.settings.progressExercises.edit', { name: exercise.name })}
                    onClick={() => setEditing({ exercise, key: Date.now() })}
                  />
                  <IconButton
                    variant="ghost"
                    label={t('admin.settings.progressExercises.archive', { name: exercise.name })}
                    disabled={archive.isPending}
                    onClick={() =>
                      archive.mutate(exercise.id, {
                        onSuccess: () => toast.show(t('admin.settings.progressExercises.archived')),
                        onError: (error) => toast.show(errorText(error), 'error'),
                      })
                    }
                  >
                    <Archive aria-hidden="true" size={18} />
                  </IconButton>
                </>
              ) : null}
            </li>
          ))}
        </ul>
      )}
      {editing ? (
        <ProgressExerciseFormSheet
          key={editing.key}
          open
          onOpenChange={(open) => {
            if (!open) setEditing(undefined);
          }}
          exercise={editing.exercise}
          programs={activePrograms}
        />
      ) : null}
    </Card>
  );
}
