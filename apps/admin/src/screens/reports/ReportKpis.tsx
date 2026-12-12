import { formatGuaraniCompact, t } from '@guaranix/shared';
import type { ClassReport, CollectionReport, EntryReport } from '@guaranix/shared/api';
import { StatTile } from '@guaranix/ui';
import { percent } from './report-period';

/** Four headline numbers above the charts. */
export function ReportKpis({
  classes,
  entries,
  collections,
  months,
}: {
  classes: ClassReport;
  entries: EntryReport;
  collections: CollectionReport;
  months: number;
}) {
  const days = entries.byDay.length || 1;
  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
      <StatTile
        labelFirst
        size="md"
        label={t('admin.reports.kpis.occupancy')}
        value={classes.occupancyRate === null ? '—' : percent(classes.occupancyRate)}
        hint={t('admin.reports.kpis.attended', { count: classes.attended })}
      />
      <StatTile
        labelFirst
        size="md"
        label={t('admin.reports.kpis.entries')}
        value={entries.entries}
        hint={
          entries.denied > 0
            ? t('admin.reports.kpis.denied', { count: entries.denied })
            : t('admin.reports.kpis.entriesPerDay', { count: Math.round(entries.entries / days) })
        }
      />
      <StatTile
        labelFirst
        size="md"
        label={t('admin.reports.kpis.collected', { months })}
        value={formatGuaraniCompact(collections.collectedGs)}
      />
      <StatTile
        labelFirst
        size="md"
        label={t('admin.reports.kpis.collectionRate')}
        value={collections.collectionRate === null ? '—' : percent(collections.collectionRate)}
        hint={
          collections.overdueGs > 0 ? (
            <span className="font-semibold text-warning">
              {t('admin.reports.kpis.overdue', {
                amount: formatGuaraniCompact(collections.overdueGs),
              })}
            </span>
          ) : undefined
        }
      />
    </div>
  );
}
