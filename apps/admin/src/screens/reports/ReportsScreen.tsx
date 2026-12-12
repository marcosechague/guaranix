import { t } from '@guaranix/shared';
import {
  Page,
  PageHeader,
  SegmentedControl,
  Skeleton,
  TabBar,
  tabId,
  tabPanelId,
} from '@guaranix/ui';
import { LoadError, useBoxClock } from '@guaranix/ui/data';
import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { useClassReport, useCollectionReport, useEntryReport } from '../../api/reports';
import { REPORT_PERIODS, collectionMonths, periodRange, type ReportPeriod } from './report-period';
import { SECTION_OPTIONS, isReportSection } from './report-sections';
import { ReportSectionPanel } from './ReportSectionPanel';

const ID_PREFIX = 'reports';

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
 * Reportes: a summary with the takeaways in plain words, then one section
 * each for classes, entries and fees. The period applies to all of them.
 */
export function ReportsScreen() {
  const { today } = useBoxClock();
  const [params, setParams] = useSearchParams();
  const requested = params.get('seccion');
  const section = isReportSection(requested) ? requested : 'resumen';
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
      <TabBar
        label={t('admin.reports.sections.label')}
        idPrefix={ID_PREFIX}
        tabs={SECTION_OPTIONS}
        value={section}
        onChange={(next) =>
          setParams(next === 'resumen' ? {} : { seccion: next }, { replace: true })
        }
      />
      <div
        role="tabpanel"
        id={tabPanelId(ID_PREFIX, section)}
        aria-labelledby={tabId(ID_PREFIX, section)}
        className="flex flex-col gap-6"
      >
        {failed ? (
          <LoadError error={failed.error} onRetry={() => void failed.refetch()} />
        ) : !classes.data || !entries.data || !collections.data ? (
          <ReportsSkeleton />
        ) : (
          <ReportSectionPanel
            section={section}
            data={{
              classes: classes.data,
              entries: entries.data,
              collections: collections.data,
              months,
            }}
          />
        )}
      </div>
    </Page>
  );
}
