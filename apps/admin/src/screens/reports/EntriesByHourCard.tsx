import { t } from '@guaranix/shared';
import type { EntryReport } from '@guaranix/shared/api';
import { ChartCard, ColumnChart } from '@guaranix/ui';

/** Opening hours only: from the first hour anyone came in to the last. */
function openHours(report: EntryReport) {
  const busy = report.byHour.filter((row) => row.entries > 0);
  const first = busy[0]?.hour ?? 6;
  const last = busy.at(-1)?.hour ?? 22;
  return report.byHour.slice(first, last + 1);
}

/** How the day fills up: entries of the whole period by hour. The peak stands out. */
export function EntriesByHourCard({ report }: { report: EntryReport }) {
  if (report.entries === 0) return null;
  const hours = openHours(report);
  const peak = Math.max(...hours.map((row) => row.entries));
  return (
    <ChartCard
      title={t('admin.reports.entries.byHourTitle')}
      hint={t('admin.reports.entries.byHourHint')}
    >
      <ColumnChart
        label={t('admin.reports.entries.byHourTitle')}
        formatTick={(value) => String(Math.round(value))}
        data={hours.map((row) => ({
          key: String(row.hour),
          label: row.hour % 2 === 0 ? String(row.hour) : '',
          description: t('admin.reports.entries.hour', {
            hour: `${String(row.hour).padStart(2, '0')}:00`,
            entries: row.entries,
          }),
          // The busiest hours in the accent; the rest as context.
          segments: [{ value: row.entries, tone: row.entries >= peak * 0.7 ? 'primary' : 'muted' }],
        }))}
      />
    </ChartCard>
  );
}
