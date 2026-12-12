import { bookings } from '@guaranix/db/schema';
import { addDays } from '@guaranix/shared';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { NOW, TODAY, bookingWorld, hoursFromNow } from '../../testing/booking-helpers';
import { expectServiceError } from '../../testing/expectations';
import { createServiceFixture, type ServiceFixture } from '../../testing/service-fixture';
import { createCharge } from '../charges';
import { classReport, collectionReport, entryReport } from './index';

let fixture: ServiceFixture;

beforeAll(async () => {
  fixture = await createServiceFixture();
});

afterAll(async () => {
  await fixture.close();
});

const lastWeek = { from: addDays(TODAY, -6), to: TODAY };

describe('reports', () => {
  it('only owners and admins read them', async () => {
    const world = bookingWorld(fixture, fixture.boxA);
    for (const role of ['coach', 'reception'] as const) {
      await expectServiceError(
        world.as(role, (context) => classReport(context, lastWeek)),
        'forbidden',
      );
      await expectServiceError(
        world.as(role, (context) => entryReport(context, lastWeek)),
        'forbidden',
      );
      await expectServiceError(
        world.as(role, (context) => collectionReport(context, { months: 3 })),
        'forbidden',
      );
    }
  });

  it('rejects ranges longer than three months', async () => {
    const world = bookingWorld(fixture, fixture.boxA);
    await expectServiceError(
      world.as('box_owner', (context) =>
        classReport(context, { from: addDays(TODAY, -120), to: TODAY }),
      ),
      'date_range_invalid',
    );
  });

  it("counts this box's classes and fees, never another box's", async () => {
    const world = bookingWorld(fixture, fixture.boxA);
    const other = bookingWorld(fixture, fixture.boxB);
    const past = await world.createClass({ startsAt: hoursFromNow(-30), capacity: 4 });
    const someone = await world.memberWith();
    await fixture.system((transaction) =>
      transaction.insert(bookings).values({
        boxId: fixture.boxA.boxId,
        classId: past.id,
        memberId: someone.member.id,
        status: 'attended',
      }),
    );
    await world.as('reception', (context) =>
      createCharge(context, {
        memberId: someone.member.id,
        memberPlanId: null,
        description: 'Cuota',
        amountGs: 123_000,
        dueOn: addDays(TODAY, -2),
        status: 'open',
      }),
    );

    const own = await world.as('box_owner', (context) => classReport(context, lastWeek));
    expect(own.classes).toBeGreaterThanOrEqual(1);
    expect(own.attended).toBeGreaterThanOrEqual(1);
    const foreign = await other.as('box_owner', (context) => classReport(context, lastWeek));
    expect(foreign.classes).toBe(0);

    const ownMoney = await world.as('box_owner', (context) =>
      collectionReport(context, { months: 1 }),
    );
    expect(ownMoney.overdueGs).toBeGreaterThanOrEqual(123_000);
    const foreignMoney = await other.as('box_owner', (context) =>
      collectionReport(context, { months: 1 }),
    );
    expect(foreignMoney.overdueGs).toBe(0);

    const entries = await other.as('box_owner', (context) => entryReport(context, lastWeek));
    expect(entries).toMatchObject({ source: 'check_in', entries: 0 });
    expect(NOW.getTime()).toBeGreaterThan(past.startsAt.getTime());
  });
});
