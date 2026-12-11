import { groupByProgram, summarizeProgress, t } from '@guaranix/shared';
import type { ProgressEntry, ProgressExercise, Program } from '@guaranix/shared/api';
import { Badge, EmptyState, ProgressExerciseRow } from '@guaranix/ui';
import { Dumbbell } from 'lucide-react';
import { useNavigate } from 'react-router';

export interface ExerciseProgressSectionProps {
  exercises: readonly ProgressExercise[];
  entries: readonly ProgressEntry[];
  programs: readonly Program[];
  /** `YYYY-MM` of today, to tag the bests of this month. */
  month: string;
}

/** The member's exercises by discipline, each with its best mark; a tap opens its history. */
export function ExerciseProgressSection({
  exercises,
  entries,
  programs,
  month,
}: ExerciseProgressSectionProps) {
  const navigate = useNavigate();
  if (exercises.length === 0) {
    return (
      <EmptyState
        framed
        icon={Dumbbell}
        title={t('member.progress.noExercisesTitle')}
        description={t('member.progress.noExercisesBody')}
      />
    );
  }
  const groups = groupByProgram(
    summarizeProgress(exercises, entries),
    programs.map((program) => program.id),
  );
  return (
    <div className="flex flex-col gap-5">
      {groups.map((group) => (
        <section key={group.programId ?? 'general'} className="flex flex-col gap-2.5">
          {groups.length > 1 ? (
            <h3 className="text-sm font-semibold text-text-secondary">
              {programs.find((program) => program.id === group.programId)?.name ??
                t('progress.general')}
            </h3>
          ) : null}
          <ul className="grid grid-cols-1 gap-2.5 md:grid-cols-2 md:gap-3">
            {group.summaries.map(({ exercise, best, latest }) => (
              <li key={exercise.id}>
                <ProgressExerciseRow
                  exercise={exercise}
                  best={best}
                  latest={latest}
                  badge={
                    best?.performedOn.startsWith(month) ? (
                      <Badge tone="accent" className="px-2 py-0.5 text-tiny">
                        {t('member.progress.newThisMonth')}
                      </Badge>
                    ) : null
                  }
                  onSelect={() => void navigate(`/progreso/${exercise.id}`)}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
