import { addDays, formatGuaraniCompact, t } from '@guaranix/shared';

export type ReportPeriod = '4' | '12';

export const REPORT_PERIODS = [
  { value: '4', label: t('admin.reports.range.fourWeeks') },
  { value: '12', label: t('admin.reports.range.twelveWeeks') },
] as const satisfies readonly { value: ReportPeriod; label: string }[];

/** The last `weeks` weeks up to today, box-local and inclusive. */
export function periodRange(today: string, period: ReportPeriod) {
  return { from: addDays(today, -(Number(period) * 7 - 1)), to: today };
}

/** Money looks back further than classes: 3 months for a month's view, 6 for a quarter's. */
export function collectionMonths(period: ReportPeriod): number {
  return period === '4' ? 3 : 6;
}

export const percent = (rate: number) => `${Math.round(rate * 100)}%`;

/** Axis ticks in guaraníes, short: `₲ 2,5 M`, `₲ 0`. */
export function guaraniTick(value: number): string {
  return value === 0 ? '₲ 0' : formatGuaraniCompact(Math.round(value));
}

export const hourLabel = (hour: number) => `${String(hour).padStart(2, '0')} h`;

/** `2026-11` → `nov` */
export function monthShort(month: string): string {
  const number = String(Number(month.slice(5, 7))) as Parameters<typeof monthName>[0];
  return monthName(number).slice(0, 3);
}

export function monthName(
  number: '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | '11' | '12',
): string {
  return t(`common.months.${number}`);
}
