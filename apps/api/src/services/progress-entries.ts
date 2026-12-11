import { progressEntries } from '@guaranix/db/schema';
import { isProgressRecord } from '@guaranix/shared';
import {
  extraProgressFields,
  missingProgressFields,
  type ProgressEntryValues,
} from '@guaranix/shared/schemas';
import { and, desc, eq } from 'drizzle-orm';
import { COACHING_ROLES, assertRole, isStaff, type ServiceContext } from './context';
import { forbidden, notFound, unprocessable } from './errors';
import { getMember, getOwnMember } from './members';
import { getProgressExercise } from './progress-exercises';

export type ProgressEntryRow = typeof progressEntries.$inferSelect;

/** A member's whole history, newest first; screens group it by exercise. */
export async function listProgressEntries(context: ServiceContext, memberId: string) {
  const member = await getMember(context, memberId);
  return context.transaction
    .select()
    .from(progressEntries)
    .where(eq(progressEntries.memberId, member.id))
    .orderBy(desc(progressEntries.performedOn), desc(progressEntries.createdAt));
}

export async function listOwnProgressEntries(context: ServiceContext) {
  return listProgressEntries(context, (await getOwnMember(context)).id);
}

async function validEntry(context: ServiceContext, input: ProgressEntryValues) {
  const exercise = await getProgressExercise(context, input.exerciseId);
  if (exercise.archivedAt) throw notFound('progress_exercise');
  if (missingProgressFields(exercise.measure, input).length > 0) {
    throw unprocessable('progress_incomplete');
  }
  if (extraProgressFields(exercise.measure, input).length > 0) {
    throw unprocessable('progress_values_mismatch');
  }
  if (input.level !== null && input.level >= exercise.levels.length) {
    throw unprocessable('progress_level_unknown');
  }
  return exercise;
}

/**
 * Saves an attempt and says whether it beats every earlier one of that member
 * on that exercise, so the app can celebrate it.
 */
async function logEntry(
  context: ServiceContext,
  memberId: string,
  input: ProgressEntryValues,
  loggedByUserId: string | null,
): Promise<{ entry: ProgressEntryRow; isPersonalRecord: boolean }> {
  const exercise = await validEntry(context, input);
  const earlier = await context.transaction
    .select({
      loadGrams: progressEntries.loadGrams,
      reps: progressEntries.reps,
      seconds: progressEntries.seconds,
      level: progressEntries.level,
    })
    .from(progressEntries)
    .where(
      and(eq(progressEntries.memberId, memberId), eq(progressEntries.exerciseId, exercise.id)),
    );
  const [entry] = await context.transaction
    .insert(progressEntries)
    .values({ boxId: context.auth.boxId, memberId, ...input, loggedByUserId })
    .returning();
  if (!entry) throw new Error('Progress entry insert returned no row');
  return { entry, isPersonalRecord: isProgressRecord(exercise.measure, input, earlier) };
}

export async function logOwnProgress(context: ServiceContext, input: ProgressEntryValues) {
  const member = await getOwnMember(context);
  return logEntry(context, member.id, input, null);
}

/** Coaches log a test or a session for a member. */
export async function logMemberProgress(
  context: ServiceContext,
  memberId: string,
  input: ProgressEntryValues,
) {
  assertRole(context.auth.role, COACHING_ROLES);
  const member = await getMember(context, memberId);
  return logEntry(context, member.id, input, context.auth.userId);
}

/**
 * Members delete only what they logged themselves; coaches delete any entry,
 * including a member's typo.
 */
export async function deleteProgressEntry(context: ServiceContext, entryId: string) {
  const [entry] = await context.transaction
    .select()
    .from(progressEntries)
    .where(eq(progressEntries.id, entryId));
  if (!entry) throw notFound('progress_entry');
  if (isStaff(context.auth.role)) {
    assertRole(context.auth.role, COACHING_ROLES);
  } else {
    const own = await getOwnMember(context);
    if (entry.memberId !== own.id) throw notFound('progress_entry');
    if (entry.loggedByUserId !== null) throw forbidden();
  }
  await context.transaction.delete(progressEntries).where(eq(progressEntries.id, entryId));
}
