import { t } from '@guaranix/shared';
import { Page, PageHeader, SegmentedControl, Skeleton } from '@guaranix/ui';
import { LoadError, useBoxClock } from '@guaranix/ui/data';
import { useState } from 'react';
import { useClassReport, useCollectionReport, useEntryReport } from '../../api/reports';
import { CollectionsCard } from './CollectionsCard';
import { EntriesByHourCard } from './EntriesByHourCard';
import { EntriesCard } from './EntriesCard';
import { InsightsCard } from './InsightsCard';
import { OccupancyHeatmapCard } from './OccupancyHeatmapCard';
import { PaymentMethodsCard } from './PaymentMethodsCard';
import { ProgramsCard } from './ProgramsCard';
import { REPORT_PERIODS, collectionMonths, periodRange, type ReportPeriod } from './report-period';
import { ReportKpis } from './ReportKpis';
import { SlotsCard } from './SlotsCard';

function ReportsSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-28 rounded-xl" />
        ))}
      </div>
      <Skeleton className="h-40 rounded-xl" />
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 rounded-xl" />
        <Skeleton className="h-80 rounded-xl" />
      </div>
    </div>
  );
}

/**
 * Reportes: which classes work and which don't, when people come in and how
 * the fees are being paid, with the takeaways in plain words on top.
 */
export function ReportsScreen() {
  const { today } = useBoxClock();
  const [period, setPeriod] = useState<ReportPeriod>('4');
  const range = periodRange(today, period);
  const months = collectionMonths(period);
  const classes = useClassReport(range.from, range.to);
  const entries = useEntryReport(range.from, range.to);
  const collections = useCollectionReport(months);
  const failed = [classes, entries, collections].find((query) => query.isError && !query.data);
  return (
    <Page layout="panel">
      <PageHeader
        size="large"
        title={t('admin.reports.title')}
        subtitle={t('admin.reports.subtitle')}
        actions={
          <SegmentedControl
            label={t('admin.reports.range.label')}
            options={REPORT_PERIODS}
            value={period}
            onChange={setPeriod}
          />
        }
      />
      {failed ? (
        <LoadError error={failed.error} onRetry={() => void failed.refetch()} />
      ) : !classes.data || !entries.data || !collections.data ? (
        <ReportsSkeleton />
      ) : (
        <>
          <ReportKpis
            classes={classes.data}
            entries={entries.data}
            collections={collections.data}
            months={months}
          />
          <InsightsCard classes={classes.data} entries={entries.data} />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <ProgramsCard report={classes.data} />
            <OccupancyHeatmapCard report={classes.data} className="lg:col-span-2" />
          </div>
          <SlotsCard report={classes.data} />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <EntriesCard report={entries.data} />
            <EntriesByHourCard report={entries.data} />
          </div>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <CollectionsCard report={collections.data} className="lg:col-span-2" />
            <PaymentMethodsCard report={collections.data} />
          </div>
        </>
      )}
    </Page>
  );
}
