import { formatGuarani, t } from '@guaranix/shared';
import type { CollectionReport } from '@guaranix/shared/api';
import { ChartCard, ChartLegend, ChartTable, ColumnChart } from '@guaranix/ui';
import { guaraniTick, monthName, monthShort } from './report-period';

type MonthNumber = Parameters<typeof monthName>[0];
const fullMonth = (month: string) => monthName(String(Number(month.slice(5, 7))) as MonthNumber);

/** Each month's fees: the paid part at the base, what is still owed on top. */
export function CollectionsCard({
  report,
  className,
}: {
  className?: string;
  report: CollectionReport;
}) {
  const describe = (row: CollectionReport['months'][number]) =>
    t('admin.reports.collections.month', {
      month: fullMonth(row.month),
      paid: formatGuarani(row.billedPaidGs),
      owed: formatGuarani(row.billedOwedGs),
    });
  return (
    <ChartCard
      className={className}
      title={t('admin.reports.collections.title')}
      hint={t('admin.reports.collections.hint')}
      aside={
        <ChartLegend
          items={[
            { label: t('admin.reports.collections.paid'), tone: 'primary' },
            { label: t('admin.reports.collections.owed'), tone: 'warning' },
          ]}
        />
      }
    >
      {report.months.every((row) => row.billedGs === 0) ? (
        <p className="text-sm text-text-secondary">{t('admin.reports.collections.empty')}</p>
      ) : (
        <>
          <ColumnChart
            label={t('admin.reports.collections.title')}
            formatTick={guaraniTick}
            data={report.months.map((row) => ({
              key: row.month,
              label: monthShort(row.month),
              description: describe(row),
              segments: [
                { value: row.billedPaidGs, tone: 'primary' },
                { value: row.billedOwedGs, tone: 'warning' },
              ],
            }))}
          />
          <ChartTable
            caption={t('admin.reports.collections.title')}
            labels={{ show: t('admin.reports.table.show'), hide: t('admin.reports.table.hide') }}
            headers={['', t('admin.reports.collections.paid'), t('admin.reports.collections.owed')]}
            rows={report.months.map((row) => [
              fullMonth(row.month),
              formatGuarani(row.billedPaidGs),
              formatGuarani(row.billedOwedGs),
            ])}
          />
        </>
      )}
    </ChartCard>
  );
}
