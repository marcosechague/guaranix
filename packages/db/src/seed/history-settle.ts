import { and, eq, gte, inArray, lt } from 'drizzle-orm';
import { accessDoors, accessEvents, bookings, classes } from '../schema';
import type { ScopedTransaction } from '../scope';

/**
 * Bookings another script left as "booked" in classes that are already over
 * (before today): most came, a few didn't, and those who came passed the turnstile.
 */
export async function settlePastBookings(
  transaction: ScopedTransaction,
  options: { boxId: string; from: Date; until: Date; random: () => number; showUpRate: number },
) {
  const pending = await transaction
    .select({
      id: bookings.id,
      memberId: bookings.memberId,
      startsAt: classes.startsAt,
      locationId: classes.locationId,
    })
    .from(bookings)
    .innerJoin(classes, eq(classes.id, bookings.classId))
    .where(
      and(
        eq(bookings.status, 'booked'),
        gte(classes.startsAt, options.from),
        lt(classes.startsAt, options.until),
      ),
    );
  const doors = await transaction.select().from(accessDoors);
  const attended: string[] = [];
  const missed: string[] = [];
  const events: (typeof accessEvents.$inferInsert)[] = [];
  for (const row of pending) {
    if (options.random() >= options.showUpRate) {
      missed.push(row.id);
      continue;
    }
    attended.push(row.id);
    const arrivedAt = new Date(
      row.startsAt.getTime() - (2 + Math.floor(options.random() * 14)) * 60_000,
    );
    await transaction
      .update(bookings)
      .set({ status: 'attended', checkedInAt: arrivedAt })
      .where(eq(bookings.id, row.id));
    const door = doors.find((candidate) => candidate.locationId === row.locationId) ?? doors[0];
    if (door) {
      events.push({
        boxId: options.boxId,
        doorId: door.id,
        memberId: row.memberId,
        direction: 'in',
        granted: true,
        source: 'device',
        occurredAt: arrivedAt,
      });
    }
  }
  events.push(
    ...(await missingPasses(transaction, options.boxId, options.from, options.until, doors)),
  );
  if (missed.length > 0) {
    await transaction
      .update(bookings)
      .set({ status: 'no_show' })
      .where(inArray(bookings.id, missed));
  }
  if (events.length > 0) await transaction.insert(accessEvents).values(events);
  return attended.length;
}

/** Attendance some script marked by hand, with no turnstile pass to match it. */
async function missingPasses(
  transaction: ScopedTransaction,
  boxId: string,
  from: Date,
  until: Date,
  doors: (typeof accessDoors.$inferSelect)[],
): Promise<(typeof accessEvents.$inferInsert)[]> {
  if (doors.length === 0) return [];
  const passed = new Set(
    (
      await transaction
        .select({ memberId: accessEvents.memberId, at: accessEvents.occurredAt })
        .from(accessEvents)
        .where(and(gte(accessEvents.occurredAt, from), lt(accessEvents.occurredAt, until)))
    ).map((row) => `${row.memberId}|${row.at.toISOString().slice(0, 13)}`),
  );
  const checkedIn = await transaction
    .select({
      memberId: bookings.memberId,
      at: bookings.checkedInAt,
      locationId: classes.locationId,
    })
    .from(bookings)
    .innerJoin(classes, eq(classes.id, bookings.classId))
    .where(
      and(
        eq(bookings.status, 'attended'),
        gte(bookings.checkedInAt, from),
        lt(bookings.checkedInAt, until),
      ),
    );
  return checkedIn.flatMap((row) => {
    if (!row.at || passed.has(`${row.memberId}|${row.at.toISOString().slice(0, 13)}`)) return [];
    const door = doors.find((candidate) => candidate.locationId === row.locationId) ?? doors[0];
    if (!door) return [];
    return [
      {
        boxId,
        doorId: door.id,
        memberId: row.memberId,
        direction: 'in' as const,
        granted: true,
        source: 'device' as const,
        occurredAt: row.at,
      },
    ];
  });
}
