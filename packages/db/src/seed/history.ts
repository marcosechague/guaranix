import { and, asc, eq, gte, lt } from 'drizzle-orm';
import {
  accessDoors,
  accessEvents,
  bookings,
  classSchedules,
  classes,
  members,
  programs,
} from '../schema';
import type { ScopedTransaction } from '../scope';
import { addMinutes, localDate, localDateTime, weekdayOf } from './calendar';
import { demandFor, seededRandom } from './history-profile';
import { seedPaymentHistory } from './history-payments';
import { settlePastBookings } from './history-settle';

const SHOW_UP_RATE = 0.9;
const MIN_MEMBERS = 5;
/** Turnstile refusals (fee overdue, no class…) per granted entry. */
const DENIED_RATE = 0.035;
const DENIAL_REASONS = ['fee_overdue', 'no_class_now', 'no_valid_plan'] as const;

export interface HistoryOptions {
  boxId: string;
  /** How many weeks back from yesterday to fill with classes and entries. */
  weeks: number;
  /** How many months back (before the current one) to fill with fees and payments. */
  months: number;
}

/**
 * Past classes with bookings and attendance, turnstile passes when the center
 * has a door, and months of fees and payments, so the Reportes screen and
 * Brodi have a believable story to tell. Local databases only.
 */
export async function seedHistory(transaction: ScopedTransaction, options: HistoryOptions) {
  const { boxId } = options;
  const random = seededRandom(options.weeks * 7919 + options.months);
  const schedules = await transaction.select().from(classSchedules);
  const programRows = await transaction.select().from(programs).orderBy(asc(programs.createdAt));
  const rank = new Map(programRows.map((program, index) => [program.id, index]));
  const activeMembers = await transaction
    .select({ id: members.id, joinedOn: members.joinedOn })
    .from(members)
    .where(eq(members.status, 'active'));
  const doors = await transaction.select().from(accessDoors);
  const doorAt = (locationId: string) =>
    doors.find((door) => door.locationId === locationId) ?? doors[0];

  const classRows: (typeof classes.$inferInsert)[] = [];
  for (let offset = options.weeks * 7; offset >= 1; offset -= 1) {
    const date = localDate(-offset);
    for (const schedule of schedules.filter((slot) => slot.weekday === weekdayOf(date))) {
      const startsAt = localDateTime(date, schedule.startTime);
      classRows.push({
        boxId,
        programId: schedule.programId,
        locationId: schedule.locationId,
        scheduleId: schedule.id,
        coachUserId: schedule.coachUserId,
        startsAt,
        endsAt: addMinutes(startsAt, schedule.durationMinutes),
        capacity: schedule.capacity,
      });
    }
  }
  if (classRows.length === 0) return { classes: 0, bookings: 0, entries: 0 };
  await transaction.insert(classes).values(classRows).onConflictDoNothing();
  // Every past class in the window without bookings, also ones another script created.
  const booked = new Set(
    (await transaction.selectDistinct({ classId: bookings.classId }).from(bookings)).map(
      (row) => row.classId,
    ),
  );
  const windowStart = localDateTime(localDate(-options.weeks * 7), '00:00');
  const now = new Date();
  // Before today only: today's rosters stay as the demo left them.
  await settlePastBookings(transaction, {
    boxId,
    from: windowStart,
    until: localDateTime(localDate(), '00:00'),
    random,
    showUpRate: SHOW_UP_RATE,
  });
  const created = (
    await transaction
      .select()
      .from(classes)
      .where(and(gte(classes.startsAt, windowStart), lt(classes.startsAt, now)))
  ).filter((row) => !booked.has(row.id));

  const bookingRows: (typeof bookings.$inferInsert)[] = [];
  const eventRows: (typeof accessEvents.$inferInsert)[] = [];
  for (const classRow of created) {
    // Seeds use Asunción's fixed UTC-3 (see calendar.ts).
    const date = new Date(classRow.startsAt.getTime() - 3 * 3_600_000).toISOString();
    const hour = Number(date.slice(11, 13));
    const weekday = new Date(`${date.slice(0, 10)}T12:00:00Z`).getUTCDay();
    const demand = demandFor(
      { hour, weekday, programRank: rank.get(classRow.programId) ?? 4 },
      random,
    );
    const joined = activeMembers.filter((member) => member.joinedOn <= date.slice(0, 10));
    // Members loaded just now (an import, a demo script) have no join date to go by.
    const eligible = joined.length >= MIN_MEMBERS ? joined : activeMembers;
    const target = Math.min(Math.round(classRow.capacity * demand), eligible.length);
    const start = Math.floor(random() * eligible.length);
    for (let index = 0; index < target; index += 1) {
      const member = eligible[(start + index) % eligible.length];
      if (!member) continue;
      const came = random() < SHOW_UP_RATE;
      const arrivedAt = new Date(
        classRow.startsAt.getTime() - (2 + Math.floor(random() * 14)) * 60_000,
      );
      bookingRows.push({
        boxId,
        classId: classRow.id,
        memberId: member.id,
        status: came ? 'attended' : 'no_show',
        checkedInAt: came ? arrivedAt : null,
      });
      const door = doorAt(classRow.locationId);
      if (!came || !door) continue;
      eventRows.push({
        boxId,
        doorId: door.id,
        memberId: member.id,
        direction: 'in',
        granted: true,
        source: 'device',
        occurredAt: arrivedAt,
      });
      if (random() < DENIED_RATE) {
        eventRows.push({
          boxId,
          doorId: door.id,
          memberId: member.id,
          direction: 'in',
          granted: false,
          source: 'device',
          reason: DENIAL_REASONS[Math.floor(random() * DENIAL_REASONS.length)] ?? 'fee_overdue',
          occurredAt: new Date(arrivedAt.getTime() - 60_000),
        });
      }
    }
  }
  for (let index = 0; index < bookingRows.length; index += 500) {
    await transaction
      .insert(bookings)
      .values(bookingRows.slice(index, index + 500))
      .onConflictDoNothing();
  }
  for (let index = 0; index < eventRows.length; index += 500) {
    await transaction.insert(accessEvents).values(eventRows.slice(index, index + 500));
  }
  await seedPaymentHistory(transaction, { boxId, months: options.months, random });
  return { classes: created.length, bookings: bookingRows.length, entries: eventRows.length };
}
