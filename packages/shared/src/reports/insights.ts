import type { ClassReport, EntryReport } from '../api/report-types';
import { weekdayOf } from '../dates/calendar-date';
import { weekdayName } from '../format/dates';
import { t } from '../i18n';

/** A slot this full is turning people away: worth another class or more spots. */
export const FULL_SLOT_RATE = 0.9;
/** A slot this empty costs a coach's hour for few people. */
export const WEAK_SLOT_RATE = 0.4;
/** Too few classes and the average says nothing. */
const MIN_CLASSES = 2;

export type InsightTone = 'good' | 'warning' | 'info';

export interface ReportInsight {
  tone: InsightTone;
  title: string;
  detail: string;
}

const percent = (rate: number) => Math.round(rate * 100);

function programInsight(report: ClassReport): ReportInsight | null {
  // Fullest first: a discipline with more classes is not more liked for that alone.
  const [top, second] = report.programs
    .filter((program) => program.classes >= MIN_CLASSES)
    .sort((first, other) => other.occupancyRate - first.occupancyRate);
  if (!top) return null;
  return {
    tone: 'good',
    title: t('admin.reports.insights.topProgram', { program: top.programName }),
    detail: second
      ? t('admin.reports.insights.topProgramVs', {
          attended: top.attended,
          occupancy: percent(top.occupancyRate),
          other: second.programName,
          otherOccupancy: percent(second.occupancyRate),
        })
      : t('admin.reports.insights.topProgramAlone', {
          attended: top.attended,
          occupancy: percent(top.occupancyRate),
        }),
  };
}

function slotInsights(report: ClassReport): ReportInsight[] {
  const steady = report.slots.filter((slot) => slot.classes >= MIN_CLASSES);
  const insights: ReportInsight[] = [];
  const full = steady.filter((slot) => slot.occupancyRate >= FULL_SLOT_RATE);
  const [fullest] = full;
  if (fullest) {
    insights.push({
      tone: 'good',
      title: t('admin.reports.insights.fullSlot', {
        weekday: weekdayName(fullest.weekday),
        time: fullest.time,
        program: fullest.programName,
      }),
      detail: t('admin.reports.insights.fullSlotDetail', {
        occupancy: percent(fullest.occupancyRate),
        count: full.length,
      }),
    });
  }
  const weakest = steady.at(-1);
  if (weakest && weakest.occupancyRate < WEAK_SLOT_RATE) {
    insights.push({
      tone: 'warning',
      title: t('admin.reports.insights.weakSlot', {
        weekday: weekdayName(weakest.weekday),
        time: weakest.time,
        program: weakest.programName,
      }),
      detail: t('admin.reports.insights.weakSlotDetail', {
        occupancy: percent(weakest.occupancyRate),
        people: String(weakest.averageAttended).replace('.', ','),
      }),
    });
  }
  return insights;
}

function peakHourInsight(report: EntryReport): ReportInsight | null {
  if (report.entries === 0) return null;
  const peak = report.byHour.reduce((best, row) => (row.entries > best.entries ? row : best));
  const next = report.byHour[peak.hour + 1]?.entries ?? 0;
  const previous = report.byHour[peak.hour - 1]?.entries ?? 0;
  const start = previous > next ? peak.hour - 1 : peak.hour;
  const inWindow = (report.byHour[start]?.entries ?? 0) + (report.byHour[start + 1]?.entries ?? 0);
  return {
    tone: 'info',
    title: t('admin.reports.insights.peakHours', {
      from: `${String(start).padStart(2, '0')}:00`,
      to: `${String(start + 2).padStart(2, '0')}:00`,
    }),
    detail: t('admin.reports.insights.peakHoursDetail', {
      share: Math.round((inWindow / report.entries) * 100),
    }),
  };
}

function quietDayInsight(report: EntryReport): ReportInsight | null {
  if (report.entries === 0) return null;
  const totals = new Map<number, { entries: number; days: number }>();
  for (const day of report.byDay) {
    const weekday = weekdayOf(day.date);
    const row = totals.get(weekday) ?? { entries: 0, days: 0 };
    row.entries += day.entries;
    row.days += 1;
    totals.set(weekday, row);
  }
  const averages = [...totals.entries()]
    .filter(([, row]) => row.entries > 0)
    .map(([weekday, row]) => ({ weekday, average: row.entries / row.days }))
    .sort((first, second) => second.average - first.average);
  const busiest = averages[0];
  const quietest = averages.at(-1);
  if (!busiest || !quietest || busiest === quietest) return null;
  return {
    tone: 'info',
    title: t('admin.reports.insights.busiestDay', {
      weekday: weekdayName(busiest.weekday).toLowerCase(),
    }),
    detail: t('admin.reports.insights.busiestDayDetail', {
      busiest: Math.round(busiest.average),
      quietest: weekdayName(quietest.weekday).toLowerCase(),
      quiet: Math.round(quietest.average),
    }),
  };
}

/**
 * Plain-language takeaways from the class and entry reports: what works, what
 * to move and when people come. Same rules on the Reportes screen and in Brodi.
 */
export function reportInsights(
  classes: ClassReport | undefined,
  entries: EntryReport | undefined,
): ReportInsight[] {
  return [
    classes ? programInsight(classes) : null,
    ...(classes ? slotInsights(classes) : []),
    entries ? peakHourInsight(entries) : null,
    entries ? quietDayInsight(entries) : null,
  ].filter((insight): insight is ReportInsight => insight !== null);
}
