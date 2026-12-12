import { describe, expect, it } from 'vitest';
import type { ClassReport, EntryReport } from '../api/report-types';
import { reportInsights } from './insights';

const slot = (programName: string, weekday: number, time: string, occupancyRate: number) => ({
  programName,
  programColor: null,
  weekday,
  time,
  classes: 4,
  averageTaken: occupancyRate * 10,
  averageCapacity: 10,
  averageAttended: occupancyRate * 9,
  occupancyRate,
});

const classes: ClassReport = {
  range: { from: '2031-03-01', to: '2031-03-28' },
  classes: 12,
  occupancyRate: 0.6,
  attended: 70,
  programs: [
    {
      programName: 'Calistenia',
      programColor: null,
      classes: 8,
      attended: 60,
      averageAttended: 7.5,
      occupancyRate: 0.8,
    },
    {
      programName: 'Boxeo',
      programColor: null,
      classes: 4,
      attended: 10,
      averageAttended: 2.5,
      occupancyRate: 0.25,
    },
  ],
  slots: [
    slot('Calistenia', 1, '19:00', 0.95),
    slot('Calistenia', 3, '18:00', 0.7),
    slot('Boxeo', 6, '09:00', 0.2),
  ],
  heatmap: [],
};

const entries: EntryReport = {
  range: { from: '2031-03-03', to: '2031-03-09' },
  source: 'turnstile',
  entries: 100,
  denied: 4,
  // Monday busy, Saturday quiet.
  byDay: ['03', '04', '05', '06', '07', '08', '09'].map((day, index) => ({
    date: `2031-03-${day}`,
    entries: [30, 20, 20, 15, 10, 5, 0][index] ?? 0,
    denied: 0,
  })),
  byHour: Array.from({ length: 24 }, (_, hour) => ({
    hour,
    entries: hour === 18 ? 30 : hour === 19 ? 40 : hour === 7 ? 30 : 0,
  })),
};

describe('reportInsights', () => {
  it('names the favorite discipline, the full and the weak slot, the peak and the busiest day', () => {
    const titles = reportInsights(classes, entries).map((insight) => insight.title);
    expect(titles).toEqual([
      'Calistenia es lo que más gusta',
      'Lunes 19:00 de Calistenia se llena',
      'Sábado 09:00 de Boxeo queda flojo',
      'La hora pico es de 18:00 a 20:00',
      'El lunes es el día que más gente viene',
    ]);
  });

  it('says nothing without data', () => {
    expect(
      reportInsights(
        { ...classes, programs: [], slots: [] },
        { ...entries, entries: 0, byDay: [], byHour: [] },
      ),
    ).toEqual([]);
  });
});
