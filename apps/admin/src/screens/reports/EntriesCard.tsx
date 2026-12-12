import { dayOfMonth, formatDayMonth, t, weekdayOf, weekdayShort } from '@guaranix/shared';
import type { EntryReport } from '@guaranix/shared/api';
import { ChartCard, ChartLegend, ChartTable, ColumnChart } from '@guaranix/ui';

/** Only Mondays get a label, so the axis reads as weeks on any screen. */
function dayLabel(date: string): string {
  return weekdayOf(date) === 1 ? String(dayOfMonth(date)) : '';
}

/** People who came in, day by day; turnstile refusals stacked on top. */
export function EntriesCard({ report }: { report: EntryReport }) {
  const turnstile = report.source === 'turnstile';
  const describe = (row: EntryReport['byDay'][number]) => {
    const date = `${weekdayShort(row.date)} ${formatDayMonth(row.date)}`;
    return turnstile && row.denied > 0
      ? t('admin.reports.entries.dayDenied', { date, entries: row.entries, denied: row.denied })
      : t('admin.reports.entries.day', { date, entries: row.entries });
  };
  const title = turnstile
    ? t('admin.reports.entries.titleTurnstile')
    : t('admin.reports.entries.titleCheckIn');
  return (
    <ChartCard
      title={title}
      hint={t('admin.reports.entries.hint')}
      aside={
        turnstile ? (
          <ChartLegend
            items={[
              { label: t('admin.reports.entries.granted'), tone: 'primary' },
              { label: t('admin.reports.entries.rejected'), tone: 'warning' },
            ]}
          />
        ) : null
      }
    >
      {report.entries === 0 ? (
        <p className="text-sm text-text-secondary">{t('admin.reports.entries.empty')}</p>
      ) : (
        <>
          <ColumnChart
            label={title}
            formatTick={(value) => String(Math.round(value))}
            data={report.byDay.map((row) => ({
              key: row.date,
              label: dayLabel(row.date),
              description: describe(row),
              segments: [
                { value: row.entries, tone: 'primary' },
                { value: turnstile ? row.denied : 0, tone: 'warning' },
              ],
            }))}
          />
          <ChartTable
            caption={title}
            labels={{ show: t('admin.reports.table.show'), hide: t('admin.reports.table.hide') }}
            headers={['', t('admin.reports.entries.granted'), t('admin.reports.entries.rejected')]}
            rows={report.byDay.map((row) => [
              `${weekdayShort(row.date)} ${formatDayMonth(row.date)}`,
              String(row.entries),
              String(row.denied),
            ])}
          />
        </>
      )}
    </ChartCard>
  );
}
