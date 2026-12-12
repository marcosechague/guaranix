import { and, count, eq, gte, inArray, lt, sql } from 'drizzle-orm';
import { bookings, classes, programs } from '@guaranix/db/schema';
import type { ClassReport } from '@guaranix/shared';
import { SPOT_STATUSES } from '../bookings';
import type { ServiceContext } from '../context';
import { summarizeClasses } from './class-figures';
import { reportWindow, type ReportRange } from './report-window';

/** Which classes fill up and which stay empty, by weekly slot and by hour. Booked classes only. */
export async function classReport(
  context: ServiceContext,
  range: ReportRange,
): Promise<ClassReport> {
  const window = await reportWindow(context, range);
  const until = context.now < window.to ? context.now : window.to;
  const past = await context.transaction
    .select({
      id: classes.id,
      startsAt: classes.startsAt,
      capacity: classes.capacity,
      programName: programs.name,
      programColor: programs.color,
    })
    .from(classes)
    .innerJoin(programs, eq(programs.id, classes.programId))
    .where(
      and(
        // Open floors (walk-in, no booking) have no "full" or "empty"; their people show in Entradas.
        eq(programs.bookingRequired, true),
        eq(classes.status, 'scheduled'),
        gte(classes.startsAt, window.from),
        lt(classes.startsAt, until),
      ),
    );
  const spots =
    past.length === 0
      ? []
      : await context.transaction
          .select({
            classId: bookings.classId,
            taken: count(),
            attended: sql<number>`count(*) filter (where ${bookings.status} = 'attended')`.mapWith(
              Number,
            ),
          })
          .from(bookings)
          .where(
            and(
              inArray(
                bookings.classId,
                past.map((row) => row.id),
              ),
              inArray(bookings.status, SPOT_STATUSES),
            ),
          )
          .groupBy(bookings.classId);
  const byClass = new Map(spots.map((row) => [row.classId, row]));
  const rows = past.map((row) => ({
    ...row,
    taken: byClass.get(row.id)?.taken ?? 0,
    attended: byClass.get(row.id)?.attended ?? 0,
  }));
  return { range: window.range, ...summarizeClasses(rows, window.timeZone) };
}
