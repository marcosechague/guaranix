import type { ClassReport, ClassSlotFigures, OccupancyCell } from '@guaranix/shared';
import { localSlot, roundAverage, roundRate } from './local-time';

/** A class that already happened, with how many spots were taken and used. */
export interface PastClass {
  startsAt: Date;
  capacity: number;
  programName: string;
  programColor: string | null;
  taken: number;
  attended: number;
}

interface Totals {
  classes: number;
  taken: number;
  capacity: number;
  attended: number;
}

const emptyTotals = (): Totals => ({ classes: 0, taken: 0, capacity: 0, attended: 0 });

function add(totals: Totals, row: PastClass) {
  totals.classes += 1;
  // A walk-in class can let more people in than its capacity; occupancy tops out at 100%.
  totals.taken += Math.min(row.taken, row.capacity);
  totals.capacity += row.capacity;
  totals.attended += row.attended;
}

/**
 * Groups past classes into weekly slots (same program, weekday and time) and
 * into a weekday × hour grid, so the owner sees which hours fill up and which
 * stay empty. Slots come fullest first.
 */
export function summarizeClasses(
  rows: readonly PastClass[],
  timeZone: string,
): Omit<ClassReport, 'range'> {
  type SlotKey = Pick<ClassSlotFigures, 'programName' | 'programColor' | 'weekday' | 'time'>;
  const slots = new Map<string, { slot: SlotKey; totals: Totals }>();
  const cells = new Map<string, { weekday: number; hour: number; totals: Totals }>();
  const programs = new Map<string, { color: string | null; totals: Totals }>();
  const overall = emptyTotals();
  for (const row of rows) {
    const { weekday, time, hour } = localSlot(timeZone, row.startsAt);
    const slotKey = `${row.programName}|${weekday}|${time}`;
    const slot = slots.get(slotKey) ?? {
      slot: { programName: row.programName, programColor: row.programColor, weekday, time },
      totals: emptyTotals(),
    };
    add(slot.totals, row);
    slots.set(slotKey, slot);
    const cellKey = `${weekday}|${hour}`;
    const cell = cells.get(cellKey) ?? { weekday, hour, totals: emptyTotals() };
    add(cell.totals, row);
    cells.set(cellKey, cell);
    const program = programs.get(row.programName) ?? {
      color: row.programColor,
      totals: emptyTotals(),
    };
    add(program.totals, row);
    programs.set(row.programName, program);
    add(overall, row);
  }
  return {
    classes: overall.classes,
    occupancyRate: overall.capacity === 0 ? null : roundRate(overall.taken / overall.capacity),
    attended: overall.attended,
    programs: [...programs.entries()]
      .map(([programName, { color, totals }]) => ({
        programName,
        programColor: color,
        classes: totals.classes,
        attended: totals.attended,
        averageAttended: roundAverage(totals.attended / totals.classes),
        occupancyRate: roundRate(totals.taken / totals.capacity),
      }))
      .sort((first, second) => second.occupancyRate - first.occupancyRate),
    slots: [...slots.values()]
      .map(({ slot, totals }) => ({
        ...slot,
        classes: totals.classes,
        averageTaken: roundAverage(totals.taken / totals.classes),
        averageCapacity: roundAverage(totals.capacity / totals.classes),
        averageAttended: roundAverage(totals.attended / totals.classes),
        occupancyRate: roundRate(totals.taken / totals.capacity),
      }))
      .sort(
        (first, second) =>
          second.occupancyRate - first.occupancyRate || second.averageTaken - first.averageTaken,
      ),
    heatmap: [...cells.values()]
      .map(({ weekday, hour, totals }): OccupancyCell => ({
        weekday,
        hour,
        classes: totals.classes,
        occupancyRate: roundRate(totals.taken / totals.capacity),
      }))
      .sort((first, second) => first.weekday - second.weekday || first.hour - second.hour),
  };
}
