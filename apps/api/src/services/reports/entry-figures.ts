import { addDays, daysBetween } from '@guaranix/shared';
import type { EntryReport } from '@guaranix/shared';
import { localSlot } from './local-time';

export interface EntryEvent {
  at: Date;
  granted: boolean;
}

/**
 * Counts entries per box-local day and per hour of the day. Every day of the
 * range gets a row, so a quiet Sunday shows as zero instead of disappearing.
 */
export function bucketEntries(
  events: readonly EntryEvent[],
  timeZone: string,
  range: { from: string; to: string },
): Pick<EntryReport, 'entries' | 'denied' | 'byDay' | 'byHour'> {
  const days = daysBetween(range.from, range.to) + 1;
  const byDay = Array.from({ length: days }, (_, index) => ({
    date: addDays(range.from, index),
    entries: 0,
    denied: 0,
  }));
  const dayIndex = new Map(byDay.map((row, index) => [row.date, index]));
  const byHour = Array.from({ length: 24 }, (_, hour) => ({ hour, entries: 0 }));
  let entries = 0;
  let denied = 0;
  for (const event of events) {
    const { date, hour } = localSlot(timeZone, event.at);
    const day = byDay[dayIndex.get(date) ?? -1];
    if (!day) continue;
    if (event.granted) {
      day.entries += 1;
      entries += 1;
      const slot = byHour[hour];
      if (slot) slot.entries += 1;
    } else {
      day.denied += 1;
      denied += 1;
    }
  }
  return { entries, denied, byDay, byHour };
}
