import { insertSuggestedProgressExercises } from '@guaranix/db';
import { programs, progressExercises } from '@guaranix/db/schema';
import type { ProgressExerciseValues } from '@guaranix/shared/schemas';
import { and, asc, eq, isNull } from 'drizzle-orm';
import { COACHING_ROLES, assertRole, type ServiceContext } from './context';
import { notFound } from './errors';

export type ProgressExerciseRow = typeof progressExercises.$inferSelect;

/** The box's active exercises, by name; archived ones keep their history but leave the list. */
export async function listProgressExercises(context: ServiceContext) {
  return context.transaction
    .select()
    .from(progressExercises)
    .where(isNull(progressExercises.archivedAt))
    .orderBy(asc(progressExercises.name));
}

/** Any exercise of the box, archived too, so old entries still show their name. */
export async function getProgressExercise(
  context: ServiceContext,
  exerciseId: string,
): Promise<ProgressExerciseRow> {
  const [exercise] = await context.transaction
    .select()
    .from(progressExercises)
    .where(eq(progressExercises.id, exerciseId));
  if (!exercise) throw notFound('progress_exercise');
  return exercise;
}

async function assertProgramExists(context: ServiceContext, programId: string | null) {
  if (programId === null) return;
  const [program] = await context.transaction
    .select({ id: programs.id })
    .from(programs)
    .where(eq(programs.id, programId));
  if (!program) throw notFound('program');
}

export async function createProgressExercise(
  context: ServiceContext,
  input: ProgressExerciseValues,
) {
  assertRole(context.auth.role, COACHING_ROLES);
  await assertProgramExists(context, input.programId);
  const [exercise] = await context.transaction
    .insert(progressExercises)
    .values({ boxId: context.auth.boxId, ...input })
    .returning();
  if (!exercise) throw new Error('Progress exercise insert returned no row');
  return exercise;
}

/**
 * Renames or regroups an exercise. The measure stays as it was: changing it
 * would make the logged history mean something else.
 */
export async function updateProgressExercise(
  context: ServiceContext,
  exerciseId: string,
  input: ProgressExerciseValues,
) {
  assertRole(context.auth.role, COACHING_ROLES);
  const current = await getProgressExercise(context, exerciseId);
  await assertProgramExists(context, input.programId);
  const levels = current.measure === 'level' ? keepLoggedLevels(current.levels, input.levels) : [];
  const [exercise] = await context.transaction
    .update(progressExercises)
    .set({ name: input.name, programId: input.programId, levels, updatedAt: context.now })
    .where(eq(progressExercises.id, exerciseId))
    .returning();
  if (!exercise) throw notFound('progress_exercise');
  return exercise;
}

/** Levels can be renamed or added at the end, never dropped, so old entries keep their step. */
function keepLoggedLevels(current: readonly string[], next: readonly string[]): string[] {
  return next.length >= current.length ? [...next] : [...next, ...current.slice(next.length)];
}

export async function archiveProgressExercise(context: ServiceContext, exerciseId: string) {
  assertRole(context.auth.role, COACHING_ROLES);
  const [exercise] = await context.transaction
    .update(progressExercises)
    .set({ archivedAt: context.now, updatedAt: context.now })
    .where(and(eq(progressExercises.id, exerciseId), isNull(progressExercises.archivedAt)))
    .returning({ id: progressExercises.id });
  if (!exercise) throw notFound('progress_exercise');
}

/** Adds the suggested starting list (calisthenics, lifts, boxing) to the box. */
export async function addSuggestedProgressExercises(context: ServiceContext) {
  assertRole(context.auth.role, COACHING_ROLES);
  return insertSuggestedProgressExercises(context.transaction, context.auth.boxId);
}
