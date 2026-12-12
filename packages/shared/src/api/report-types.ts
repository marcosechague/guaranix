import type { PaymentMethod } from '../domain';

/** One weekly slot (program, weekday and start time) over the report's range. */
export interface ClassSlotFigures {
  programName: string;
  programColor: string | null;
  /** 0 = Sunday … 6 = Saturday. */
  weekday: number;
  /** Box-local start, `19:00`. */
  time: string;
  classes: number;
  /** Booked spots per class, on average. */
  averageTaken: number;
  averageCapacity: number;
  /** Members who actually came, per class. */
  averageAttended: number;
  occupancyRate: number;
}

/** Average occupancy of the classes that start in one weekday and hour. */
export interface OccupancyCell {
  weekday: number;
  hour: number;
  classes: number;
  occupancyRate: number;
}

/** One discipline (CrossFit, Calistenia, Boxeo…) over the report's range. */
export interface ProgramFigures {
  programName: string;
  programColor: string | null;
  classes: number;
  /** Members who came, all classes together. */
  attended: number;
  averageAttended: number;
  occupancyRate: number;
}

export interface ClassReport {
  range: { from: string; to: string };
  classes: number;
  occupancyRate: number | null;
  attended: number;
  /** Most attended first. */
  programs: ProgramFigures[];
  /** Fullest first. */
  slots: ClassSlotFigures[];
  heatmap: OccupancyCell[];
}

/** Where entries come from: the turnstile when the center has one, else check-ins. */
export type EntrySource = 'turnstile' | 'check_in';

export interface EntryReport {
  range: { from: string; to: string };
  source: EntrySource;
  entries: number;
  /** Refused at the turnstile (fee overdue, no class…). Always 0 for check-ins. */
  denied: number;
  byDay: { date: string; entries: number; denied: number }[];
  /** 24 rows, hour 0 to 23, box-local. */
  byHour: { hour: number; entries: number }[];
}

export interface CollectionMonth {
  /** `2026-11` */
  month: string;
  /** Everything confirmed as paid inside the month, whatever it was for. */
  collectedGs: number;
  /** Fees due that month… */
  billedGs: number;
  /** …how much of them is already paid… */
  billedPaidGs: number;
  /** …and how much is still owed (past due or not yet). */
  billedOwedGs: number;
}

export interface CollectionReport {
  months: CollectionMonth[];
  byMethod: { method: PaymentMethod; amountGs: number; payments: number }[];
  collectedGs: number;
  /** Paid share of the fees due in the period, 0 to 1; null without fees. */
  collectionRate: number | null;
  overdueGs: number;
}
