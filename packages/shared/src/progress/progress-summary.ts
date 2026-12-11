import type { ProgressMeasure } from '../domain/enums';
import { bestProgressEntry, type ProgressValues } from './progress-score';

interface ExerciseLike {
  id: string;
  programId: string | null;
  measure: ProgressMeasure;
}

interface EntryLike extends ProgressValues {
  exerciseId: string;
  performedOn: string;
}

export interface ExerciseProgress<Exercise, Entry> {
  exercise: Exercise;
  /** Oldest first, ready to chart. */
  history: Entry[];
  best: Entry | undefined;
  latest: Entry | undefined;
}

/** One summary per exercise; exercises with entries first, then the rest by name order given. */
export function summarizeProgress<Exercise extends ExerciseLike, Entry extends EntryLike>(
  exercises: readonly Exercise[],
  entries: readonly Entry[],
): ExerciseProgress<Exercise, Entry>[] {
  const summaries = exercises.map((exercise) => {
    const history = entries
      .filter((entry) => entry.exerciseId === exercise.id)
      .sort((a, b) => a.performedOn.localeCompare(b.performedOn));
    return {
      exercise,
      history,
      best: bestProgressEntry(exercise.measure, history),
      latest: history.at(-1),
    };
  });
  return [
    ...summaries.filter((summary) => summary.history.length > 0),
    ...summaries.filter((summary) => summary.history.length === 0),
  ];
}

/** Groups summaries by discipline, in the order the programs are given; "general" last. */
export function groupByProgram<Summary extends { exercise: { programId: string | null } }>(
  summaries: readonly Summary[],
  programIds: readonly string[],
): { programId: string | null; summaries: Summary[] }[] {
  const order = [...programIds, null];
  return order
    .map((programId) => ({
      programId,
      summaries: summaries.filter((summary) =>
        programId === null
          ? summary.exercise.programId === null || !programIds.includes(summary.exercise.programId)
          : summary.exercise.programId === programId,
      ),
    }))
    .filter((group) => group.summaries.length > 0);
}
