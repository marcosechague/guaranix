import { suggestedExercisesFor } from '@guaranix/shared';
import { eq } from 'drizzle-orm';
import { programs, progressExercises } from '../schema';
import type { ScopedTransaction } from '../scope';

/**
 * Adds the suggested exercise list (calisthenics, lifts, boxing) to a box,
 * each under the class type it matches. Used at sign-up and from Ajustes.
 */
export async function insertSuggestedProgressExercises(
  transaction: ScopedTransaction,
  boxId: string,
) {
  const boxPrograms = await transaction
    .select({ id: programs.id, name: programs.name })
    .from(programs)
    .where(eq(programs.boxId, boxId));
  const suggested = suggestedExercisesFor(boxPrograms);
  if (suggested.length === 0) return [];
  return transaction
    .insert(progressExercises)
    .values(suggested.map((exercise) => ({ boxId, ...exercise })))
    .returning();
}
