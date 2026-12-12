import { describe, expect, it } from 'vitest';
import { summarizeClasses } from './class-figures';
import { monthsEndingAt, summarizeCollections } from './collection-figures';
import { bucketEntries } from './entry-figures';

const ZONE = 'America/Asuncion';
// Asunción is UTC-3 all year: 22:00 UTC is 19:00 local.
const at = (date: string, utcTime: string) => new Date(`${date}T${utcTime}:00Z`);

describe('summarizeClasses', () => {
  const classOf = (
    date: string,
    utcTime: string,
    program: string,
    taken: number,
    attended = taken,
  ) => ({
    startsAt: at(date, utcTime),
    capacity: 10,
    programName: program,
    programColor: null,
    taken,
    attended,
  });

  it('groups weekly slots, ranks them fullest first and caps walk-ins at capacity', () => {
    const report = summarizeClasses(
      [
        // Tuesdays 19:00 CrossFit: 9 and 12 (a walk-in over capacity counts as full).
        classOf('2031-03-04', '22:00', 'CrossFit', 9, 8),
        classOf('2031-03-11', '22:00', 'CrossFit', 12, 12),
        // Tuesdays 07:00 Boxeo: 2 and 2.
        classOf('2031-03-04', '10:00', 'Boxeo', 2, 1),
        classOf('2031-03-11', '10:00', 'Boxeo', 2, 2),
      ],
      ZONE,
    );
    expect(report.classes).toBe(4);
    expect(report.occupancyRate).toBe(0.575);
    expect(report.attended).toBe(23);
    expect(report.slots.map((slot) => [slot.programName, slot.weekday, slot.time])).toEqual([
      ['CrossFit', 2, '19:00'],
      ['Boxeo', 2, '07:00'],
    ]);
    expect(report.slots[0]).toMatchObject({ classes: 2, averageTaken: 9.5, occupancyRate: 0.95 });
    expect(report.slots[1]).toMatchObject({ averageAttended: 1.5, occupancyRate: 0.2 });
    expect(report.programs.map((program) => program.programName)).toEqual(['CrossFit', 'Boxeo']);
    expect(report.heatmap).toEqual([
      { weekday: 2, hour: 7, classes: 2, occupancyRate: 0.2 },
      { weekday: 2, hour: 19, classes: 2, occupancyRate: 0.95 },
    ]);
  });

  it('has no occupancy without classes', () => {
    expect(summarizeClasses([], ZONE)).toMatchObject({ classes: 0, occupancyRate: null });
  });
});

describe('bucketEntries', () => {
  it('fills every day of the range and counts refusals apart', () => {
    const report = bucketEntries(
      [
        { at: at('2031-03-03', '21:30'), granted: true },
        { at: at('2031-03-03', '22:10'), granted: true },
        { at: at('2031-03-03', '22:15'), granted: false },
        // 01:00 UTC on the 5th is still the 4th in Asunción.
        { at: at('2031-03-05', '01:00'), granted: true },
        // Outside the range.
        { at: at('2031-03-09', '12:00'), granted: true },
      ],
      ZONE,
      { from: '2031-03-03', to: '2031-03-05' },
    );
    expect(report.entries).toBe(3);
    expect(report.denied).toBe(1);
    expect(report.byDay).toEqual([
      { date: '2031-03-03', entries: 2, denied: 1 },
      { date: '2031-03-04', entries: 1, denied: 0 },
      { date: '2031-03-05', entries: 0, denied: 0 },
    ]);
    expect(report.byHour).toHaveLength(24);
    expect(report.byHour[18]?.entries).toBe(1);
    expect(report.byHour[19]?.entries).toBe(1);
    expect(report.byHour[22]?.entries).toBe(1);
  });
});

describe('summarizeCollections', () => {
  it('lists the months across a year change', () => {
    expect(monthsEndingAt('2031-02', 4)).toEqual(['2030-11', '2030-12', '2031-01', '2031-02']);
  });

  it('splits each month into paid and owed, and adds up overdue fees only', () => {
    const report = summarizeCollections({
      months: ['2031-02', '2031-03'],
      payments: [
        // 02:00 UTC on March 1st is still February in Asunción.
        { paidAt: at('2031-03-01', '02:00'), amountGs: 300_000, method: 'cash' },
        { paidAt: at('2031-03-02', '13:00'), amountGs: 250_000, method: 'bank_transfer' },
        { paidAt: at('2031-03-03', '13:00'), amountGs: 50_000, method: 'cash' },
        { paidAt: at('2031-01-20', '13:00'), amountGs: 999_000, method: 'cash' },
      ],
      fees: [
        { dueOn: '2031-02-10', amountGs: 300_000, paidGs: 300_000 },
        { dueOn: '2031-02-15', amountGs: 200_000, paidGs: 50_000 },
        { dueOn: '2031-03-01', amountGs: 250_000, paidGs: 250_000 },
        // Overpaid fees never count more than they cost.
        { dueOn: '2031-03-02', amountGs: 100_000, paidGs: 120_000 },
        // Not due yet: owed but not overdue.
        { dueOn: '2031-03-20', amountGs: 300_000, paidGs: 0 },
      ],
      timeZone: ZONE,
      today: '2031-03-03',
    });
    expect(report.months).toEqual([
      {
        month: '2031-02',
        collectedGs: 300_000,
        billedGs: 500_000,
        billedPaidGs: 350_000,
        billedOwedGs: 150_000,
      },
      {
        month: '2031-03',
        collectedGs: 300_000,
        billedGs: 650_000,
        billedPaidGs: 350_000,
        billedOwedGs: 300_000,
      },
    ]);
    expect(report.collectedGs).toBe(600_000);
    expect(report.overdueGs).toBe(150_000);
    expect(report.collectionRate).toBe(0.609);
    expect(report.byMethod).toEqual([
      { method: 'cash', amountGs: 350_000, payments: 2 },
      { method: 'bank_transfer', amountGs: 250_000, payments: 1 },
    ]);
  });

  it('has no collection rate without fees', () => {
    const report = summarizeCollections({
      months: ['2031-03'],
      payments: [],
      fees: [],
      timeZone: ZONE,
      today: '2031-03-03',
    });
    expect(report.collectionRate).toBeNull();
  });
});
