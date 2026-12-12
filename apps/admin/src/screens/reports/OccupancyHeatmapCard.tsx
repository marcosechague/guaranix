import { t, weekdayName } from '@guaranix/shared';
import type { ClassReport } from '@guaranix/shared/api';
import { ChartCard, ChartTable, HeatmapGrid } from '@guaranix/ui';
import { hourLabel, percent } from './report-period';

/** Monday first, the way a week reads in Paraguay. */
const WEEK = [1, 2, 3, 4, 5, 6, 0] as const;
const shortDay = (weekday: number) => weekdayName(weekday).slice(0, 3);

/** When the classes fill up: weekdays down, hours across, shaded by occupancy. */
export function OccupancyHeatmapCard({
  report,
  className,
}: {
  className?: string;
  report: ClassReport;
}) {
  if (report.heatmap.length === 0) return null;
  const hours = [...new Set(report.heatmap.map((cell) => cell.hour))].sort((a, b) => a - b);
  const days = WEEK.filter((weekday) => report.heatmap.some((cell) => cell.weekday === weekday));
  const describe = (cell: (typeof report.heatmap)[number]) =>
    t('admin.reports.heatmap.cell', {
      weekday: weekdayName(cell.weekday),
      hour: `${String(cell.hour).padStart(2, '0')}:00`,
      occupancy: Math.round(cell.occupancyRate * 100),
      classes: cell.classes,
    });
  return (
    <ChartCard
      className={className}
      title={t('admin.reports.heatmap.title')}
      hint={t('admin.reports.heatmap.hint')}
    >
      <HeatmapGrid
        label={t('admin.reports.heatmap.title')}
        emptyLabel={t('admin.reports.heatmap.none')}
        legend={{ less: t('admin.reports.heatmap.less'), more: t('admin.reports.heatmap.more') }}
        rows={days.map((weekday) => ({ key: weekday, label: shortDay(weekday) }))}
        columns={hours.map((hour) => ({ key: hour, label: String(hour) }))}
        cells={report.heatmap.map((cell) => ({
          row: cell.weekday,
          column: cell.hour,
          value: cell.occupancyRate,
          description: describe(cell),
        }))}
      />
      <ChartTable
        caption={t('admin.reports.heatmap.title')}
        labels={{ show: t('admin.reports.table.show'), hide: t('admin.reports.table.hide') }}
        headers={['', ...hours.map(hourLabel)]}
        rows={days.map((weekday) => [
          shortDay(weekday),
          ...hours.map((hour) => {
            const cell = report.heatmap.find(
              (item) => item.weekday === weekday && item.hour === hour,
            );
            return cell ? percent(cell.occupancyRate) : '—';
          }),
        ])}
      />
    </ChartCard>
  );
}
