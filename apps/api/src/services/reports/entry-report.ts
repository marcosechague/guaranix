import { and, gte, isNotNull, lt, ne } from 'drizzle-orm';
import { accessDoors, accessEvents, bookings } from '@guaranix/db/schema';
import type { EntryReport } from '@guaranix/shared';
import type { ServiceContext } from '../context';
import { bucketEntries, type EntryEvent } from './entry-figures';
import { reportWindow, type ReportRange } from './report-window';

async function turnstileEvents(context: ServiceContext, from: Date, to: Date) {
  const rows = await context.transaction
    .select({ at: accessEvents.occurredAt, granted: accessEvents.granted })
    .from(accessEvents)
    .where(
      and(
        ne(accessEvents.direction, 'out'),
        gte(accessEvents.occurredAt, from),
        lt(accessEvents.occurredAt, to),
      ),
    );
  return rows satisfies EntryEvent[];
}

async function checkInEvents(context: ServiceContext, from: Date, to: Date) {
  const rows = await context.transaction
    .select({ at: bookings.checkedInAt })
    .from(bookings)
    .where(
      and(
        isNotNull(bookings.checkedInAt),
        gte(bookings.checkedInAt, from),
        lt(bookings.checkedInAt, to),
      ),
    );
  return rows.flatMap((row): EntryEvent[] => (row.at ? [{ at: row.at, granted: true }] : []));
}

/**
 * Who came in, per day and per hour. A center with a turnstile counts every
 * pass (and every refusal); one without counts check-ins to classes.
 */
export async function entryReport(
  context: ServiceContext,
  range: ReportRange,
): Promise<EntryReport> {
  const window = await reportWindow(context, range);
  const [door] = await context.transaction
    .select({ id: accessDoors.id })
    .from(accessDoors)
    .limit(1);
  const source = door ? 'turnstile' : 'check_in';
  const events =
    source === 'turnstile'
      ? await turnstileEvents(context, window.from, window.to)
      : await checkInEvents(context, window.from, window.to);
  return { range: window.range, source, ...bucketEntries(events, window.timeZone, window.range) };
}
