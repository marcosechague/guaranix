import { progressEntrySchema, progressExerciseSchema } from '@guaranix/shared/schemas';
import type { ProgressEntryInput, ProgressExerciseInput } from '@guaranix/shared/schemas';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { TODAY, bookingWorld } from '../testing/booking-helpers';
import { expectServiceError } from '../testing/expectations';
import { createServiceFixture, type ServiceFixture } from '../testing/service-fixture';
import {
  deleteProgressEntry,
  listOwnProgressEntries,
  listProgressEntries,
  logMemberProgress,
  logOwnProgress,
} from './progress-entries';
import {
  addSuggestedProgressExercises,
  archiveProgressExercise,
  createProgressExercise,
  listProgressExercises,
  updateProgressExercise,
} from './progress-exercises';

let fixture: ServiceFixture;
let world: ReturnType<typeof bookingWorld>;

beforeAll(async () => {
  fixture = await createServiceFixture();
  world = bookingWorld(fixture, fixture.boxA);
});

afterAll(async () => {
  await fixture.close();
});

const exercise = (input: ProgressExerciseInput) => progressExerciseSchema.parse(input);
const entry = (input: Omit<ProgressEntryInput, 'performedOn'>) =>
  progressEntrySchema.parse({ ...input, performedOn: TODAY });

function createExercise(input: ProgressExerciseInput) {
  return world.as('coach', (context) => createProgressExercise(context, exercise(input)));
}

describe('progress exercises', () => {
  it('lets coaches build the list and keeps members and reception out', async () => {
    for (const role of ['reception', 'member'] as const) {
      await expectServiceError(
        world.as(role, (context) =>
          createProgressExercise(context, exercise({ name: 'Dominadas', measure: 'reps' })),
        ),
        'forbidden',
      );
    }
    const created = await createExercise({ name: 'Dominadas', measure: 'reps' });
    const listed = await world.as('member', listProgressExercises);
    expect(listed.map((row) => row.id)).toContain(created.id);
  });

  it('rejects a class type of another box', async () => {
    const otherBoxProgram = await bookingWorld(fixture, fixture.boxB).programId();
    await expectServiceError(
      createExercise({ name: 'Sentadilla', measure: 'load', programId: otherBoxProgram }),
      'program_not_found',
    );
  });

  it('keeps the measure and never drops logged levels on edit', async () => {
    const frontLever = await createExercise({
      name: 'Front lever',
      measure: 'level',
      levels: ['Recogido', 'Straddle', 'Completo'],
    });
    const updated = await world.as('coach', (context) =>
      updateProgressExercise(
        context,
        frontLever.id,
        exercise({ name: 'Front lever estricto', measure: 'level', levels: ['Tuck', 'Straddle'] }),
      ),
    );
    expect(updated.name).toBe('Front lever estricto');
    expect(updated.measure).toBe('level');
    expect(updated.levels).toEqual(['Tuck', 'Straddle', 'Completo']);
  });

  it('archives an exercise so it leaves the list', async () => {
    const created = await createExercise({ name: 'Burpees', measure: 'reps' });
    await world.as('coach', (context) => archiveProgressExercise(context, created.id));
    const listed = await world.as('coach', listProgressExercises);
    expect(listed.some((row) => row.id === created.id)).toBe(false);
    await expectServiceError(
      world.as('member', (context) =>
        logOwnProgress(context, entry({ exerciseId: created.id, reps: 10 })),
      ),
      'progress_exercise_not_found',
    );
  });

  it('adds the suggested list under the matching class types', async () => {
    const added = await world.as('box_owner', addSuggestedProgressExercises);
    expect(added.length).toBeGreaterThan(5);
    expect(added.every((row) => row.boxId === fixture.boxA.boxId)).toBe(true);
  });
});

describe('progress entries', () => {
  it('flags a new best for the member and keeps every attempt', async () => {
    const pullUps = await createExercise({ name: 'Dominadas estrictas', measure: 'reps' });
    const member = await world.memberWith();
    const log = (reps: number) =>
      member.act((context) => logOwnProgress(context, entry({ exerciseId: pullUps.id, reps })));

    expect((await log(8)).isPersonalRecord).toBe(false);
    expect((await log(10)).isPersonalRecord).toBe(true);
    expect((await log(9)).isPersonalRecord).toBe(false);
    const history = await member.act(listOwnProgressEntries);
    expect(history.map((row) => row.reps).sort()).toEqual([10, 8, 9].sort());
  });

  it('compares lifts on the estimated max', async () => {
    const bench = await createExercise({ name: 'Press de banca', measure: 'load' });
    const member = await world.memberWith();
    const log = (loadGrams: number, reps: number) =>
      member.act((context) =>
        logOwnProgress(context, entry({ exerciseId: bench.id, loadGrams, reps })),
      );
    await log(80_000, 5);
    expect((await log(85_000, 3)).isPersonalRecord).toBe(true);
    expect((await log(85_000, 1)).isPersonalRecord).toBe(false);
  });

  it('requires the values of the measure and nothing else', async () => {
    const handstand = await createExercise({ name: 'Handstand', measure: 'duration' });
    const planche = await createExercise({
      name: 'Planche',
      measure: 'level',
      levels: ['Recogida', 'Completa'],
    });
    const member = await world.memberWith();
    await expectServiceError(
      member.act((context) => logOwnProgress(context, entry({ exerciseId: handstand.id }))),
      'progress_incomplete',
    );
    await expectServiceError(
      member.act((context) =>
        logOwnProgress(context, entry({ exerciseId: handstand.id, seconds: 30, loadGrams: 5000 })),
      ),
      'progress_values_mismatch',
    );
    await expectServiceError(
      member.act((context) => logOwnProgress(context, entry({ exerciseId: planche.id, level: 2 }))),
      'progress_level_unknown',
    );
    const saved = await member.act((context) =>
      logOwnProgress(context, entry({ exerciseId: planche.id, level: 1, seconds: 3 })),
    );
    expect(saved.entry.loggedByUserId).toBeNull();
  });

  it('lets coaches log and see a member, and reception only see', async () => {
    const dips = await createExercise({ name: 'Fondos', measure: 'reps' });
    const member = await world.memberWith();
    const memberId = member.member.id;
    const logged = await world.as('coach', (context) =>
      logMemberProgress(context, memberId, entry({ exerciseId: dips.id, reps: 15 })),
    );
    expect(logged.entry.loggedByUserId).toBe(fixture.boxA.userIds.coach);
    await expectServiceError(
      world.as('reception', (context) =>
        logMemberProgress(context, memberId, entry({ exerciseId: dips.id, reps: 15 })),
      ),
      'forbidden',
    );
    const seen = await world.as('reception', (context) => listProgressEntries(context, memberId));
    expect(seen).toHaveLength(1);
  });

  it('lets a member delete only what they logged themselves', async () => {
    const squats = await createExercise({ name: 'Sentadilla búlgara', measure: 'reps' });
    const member = await world.memberWith();
    const other = await world.memberWith();
    const own = await member.act((context) =>
      logOwnProgress(context, entry({ exerciseId: squats.id, reps: 12 })),
    );
    const byCoach = await world.as('coach', (context) =>
      logMemberProgress(context, member.member.id, entry({ exerciseId: squats.id, reps: 20 })),
    );
    await expectServiceError(
      other.act((context) => deleteProgressEntry(context, own.entry.id)),
      'progress_entry_not_found',
    );
    await expectServiceError(
      member.act((context) => deleteProgressEntry(context, byCoach.entry.id)),
      'forbidden',
    );
    await member.act((context) => deleteProgressEntry(context, own.entry.id));
    await world.as('coach', (context) => deleteProgressEntry(context, byCoach.entry.id));
    expect(await member.act(listOwnProgressEntries)).toHaveLength(0);
  });

  it('never shows one box the entries or exercises of another', async () => {
    const pistol = await createExercise({ name: 'Pistol squat', measure: 'reps' });
    const member = await world.memberWith();
    await member.act((context) =>
      logOwnProgress(context, entry({ exerciseId: pistol.id, reps: 5 })),
    );
    const otherBox = bookingWorld(fixture, fixture.boxB);
    const exercisesSeen = await otherBox.as('coach', listProgressExercises);
    expect(exercisesSeen.some((row) => row.id === pistol.id)).toBe(false);
    await expectServiceError(
      otherBox.as('coach', (context) => listProgressEntries(context, member.member.id)),
      'member_not_found',
    );
    const stranger = await otherBox.memberWith();
    await expectServiceError(
      stranger.act((context) => logOwnProgress(context, entry({ exerciseId: pistol.id, reps: 5 }))),
      'progress_exercise_not_found',
    );
  });
});
