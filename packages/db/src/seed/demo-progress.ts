import { progressEntries, progressExercises } from '../schema';
import type { ScopedTransaction } from '../scope';
import { localDate } from './calendar';

/**
 * A few weeks of exercise progress for one member: pull-ups going up, a bench
 * press, a handstand hold and a front lever progression, one logged by the coach.
 */
export async function seedProgress(
  transaction: ScopedTransaction,
  context: { boxId: string; coachId: string; memberId: string },
) {
  const { boxId, coachId, memberId } = context;
  const exercises = await transaction
    .insert(progressExercises)
    .values([
      { boxId, name: 'Dominadas', measure: 'reps' as const },
      { boxId, name: 'Press de banca', measure: 'load' as const },
      { boxId, name: 'Handstand', measure: 'duration' as const },
      {
        boxId,
        name: 'Front lever',
        measure: 'level' as const,
        levels: ['Recogido', 'Recogido avanzado', 'Una pierna', 'Straddle', 'Completo'],
      },
    ])
    .returning();
  const [pullUps, bench, handstand, frontLever] = exercises;
  if (!pullUps || !bench || !handstand || !frontLever) throw new Error('Exercises not created');

  const weeksAgo = (weeks: number) => localDate(-7 * weeks);
  const base = { boxId, memberId };
  await transaction.insert(progressEntries).values([
    ...[6, 8, 9, 11, 12].map((reps, index) => ({
      ...base,
      exerciseId: pullUps.id,
      reps,
      performedOn: weeksAgo(8 - index * 2),
    })),
    ...[
      [60_000, 8],
      [65_000, 6],
      [70_000, 5],
      [72_500, 5],
    ].map(([loadGrams, reps], index) => ({
      ...base,
      exerciseId: bench.id,
      loadGrams,
      reps,
      performedOn: weeksAgo(7 - index * 2),
    })),
    ...[12, 20, 28].map((seconds, index) => ({
      ...base,
      exerciseId: handstand.id,
      seconds,
      performedOn: weeksAgo(6 - index * 2),
    })),
    { ...base, exerciseId: frontLever.id, level: 0, seconds: 15, performedOn: weeksAgo(6) },
    { ...base, exerciseId: frontLever.id, level: 1, seconds: 8, performedOn: weeksAgo(3) },
    {
      ...base,
      exerciseId: frontLever.id,
      level: 1,
      seconds: 12,
      performedOn: weeksAgo(1),
      loggedByUserId: coachId,
      notes: 'Test de fin de mes',
    },
  ]);
}
