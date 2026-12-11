import { and, eq } from 'drizzle-orm';
import { bookings, programs } from '@guaranix/db/schema';
import { addDays } from '@guaranix/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { TODAY, bookingWorld, hoursFromNow } from '../testing/booking-helpers';
import { expectServiceError } from '../testing/expectations';
import { createServiceFixture, type ServiceFixture } from '../testing/service-fixture';
import { bookClass } from './bookings';
import { checkInWithPass, issueOwnCheckInPass } from './check-ins';
import { listClasses } from './classes';
import { updateProgram } from './programs';

const SECRET = 'test-auth-secret';
const WALK_IN = `Musculación ${Date.now()}`;

let fixture: ServiceFixture;
let world: ReturnType<typeof bookingWorld>;

beforeAll(async () => {
  fixture = await createServiceFixture();
  world = bookingWorld(fixture, fixture.boxA);
  await fixture.system((transaction) =>
    transaction
      .insert(programs)
      .values({ boxId: fixture.boxA.boxId, name: WALK_IN, bookingRequired: false }),
  );
});

beforeEach(async () => {
  await world.setPolicy({
    bookingOpensHoursBefore: 168,
    bookingClosesMinutesBefore: 0,
    checkInDeskEnabled: true,
  });
});

afterAll(async () => {
  await fixture.close();
});

let day = 600;
/** Far from the days other test files use, so their classes are never in the window. */
function freshDay() {
  day += 1;
  const now = hoursFromNow(day * 24);
  return {
    now,
    today: addDays(TODAY, day),
    at: (hours: number) => new Date(now.getTime() + hours * 3_600_000),
  };
}

describe('classes without booking', () => {
  it('cannot be booked by members, and the list says so', async () => {
    const { now, at, today } = freshDay();
    const member = await world.memberWith(await world.createPlanOf({ kind: 'unlimited' }), today);
    const classRow = await world.createClass({ startsAt: at(5), program: WALK_IN });
    await expectServiceError(
      member.act((context) => bookClass(context, { classId: classRow.id }), now),
      'walk_in_only',
    );
    const listed = await member.act(
      (context) => listClasses(context, { from: today, to: today }),
      now,
    );
    expect(listed.find((item) => item.id === classRow.id)).toMatchObject({
      bookingRequired: false,
    });
  });

  it('lets a member in at the entrance even after the class started', async () => {
    const { now, at, today } = freshDay();
    const member = await world.memberWith(await world.createPlanOf({ kind: 'unlimited' }), today);
    const classRow = await world.createClass({ startsAt: at(-0.5), program: WALK_IN });
    const { pass } = await member.act((context) => issueOwnCheckInPass(context, SECRET), now);
    const result = await world.as(
      'reception',
      (context) => checkInWithPass(context, SECRET, pass),
      now,
    );
    expect(result).toMatchObject({
      outcome: 'checked_in',
      walkIn: true,
      class: { id: classRow.id },
    });
    const [booking] = await fixture.system((transaction) =>
      transaction
        .select()
        .from(bookings)
        .where(and(eq(bookings.classId, classRow.id), eq(bookings.memberId, member.member.id))),
    );
    expect(booking?.status).toBe('attended');
  });

  it('only owners and admins change whether a class type takes bookings', async () => {
    const programId = await world.programId(WALK_IN);
    await expectServiceError(
      world.as('coach', (context) => updateProgram(context, programId, { bookingRequired: true })),
      'forbidden',
    );
    const saved = await world.as('box_admin', (context) =>
      updateProgram(context, programId, { bookingRequired: true }),
    );
    expect(saved.bookingRequired).toBe(true);
    await world.as('box_owner', (context) =>
      updateProgram(context, programId, { bookingRequired: false }),
    );
  });
});
