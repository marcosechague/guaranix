import { dateOfInstant, formatTimeIn, weekdayOf } from '@guaranix/shared';

/** Where an instant falls on the box's wall clock: date, weekday, `HH:mm` and hour. */
export function localSlot(timeZone: string, instant: Date) {
  const date = dateOfInstant(timeZone, instant);
  const time = formatTimeIn(timeZone, instant);
  return { date, weekday: weekdayOf(date), time, hour: Number(time.slice(0, 2)) };
}

/** Rounds a ratio to three decimals, like the dashboard does. */
export function roundRate(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/** One decimal for averages such as "8,4 people per class". */
export function roundAverage(value: number): number {
  return Math.round(value * 10) / 10;
}
