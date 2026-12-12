import type { ClassReport, CollectionReport, EntryReport } from '@guaranix/shared/api';
import { CollectionsCard } from './CollectionsCard';
import { EntriesByHourCard } from './EntriesByHourCard';
import { EntriesCard } from './EntriesCard';
import { InsightsCard } from './InsightsCard';
import { OccupancyHeatmapCard } from './OccupancyHeatmapCard';
import { PaymentMethodsCard } from './PaymentMethodsCard';
import { ProgramsCard } from './ProgramsCard';
import { ReportKpis } from './ReportKpis';
import type { ReportSection } from './report-sections';
import { SlotsCard } from './SlotsCard';

export interface ReportData {
  classes: ClassReport;
  entries: EntryReport;
  collections: CollectionReport;
  months: number;
}

/**
 * One section of Reportes. The summary answers "how is it going and what
 * should I change"; each other section has the charts behind it.
 */
export function ReportSectionPanel({
  section,
  data,
}: {
  section: ReportSection;
  data: ReportData;
}) {
  switch (section) {
    case 'clases':
      return (
        <>
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <ProgramsCard report={data.classes} />
            <OccupancyHeatmapCard report={data.classes} className="lg:col-span-2" />
          </div>
          <SlotsCard report={data.classes} />
        </>
      );
    case 'entradas':
      return (
        <>
          <EntriesCard report={data.entries} />
          <EntriesByHourCard report={data.entries} />
        </>
      );
    case 'cobros':
      return (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <CollectionsCard report={data.collections} className="lg:col-span-2" />
          <PaymentMethodsCard report={data.collections} />
        </div>
      );
    default:
      return (
        <>
          <ReportKpis
            classes={data.classes}
            entries={data.entries}
            collections={data.collections}
            months={data.months}
          />
          <InsightsCard classes={data.classes} entries={data.entries} />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <ProgramsCard report={data.classes} />
            <EntriesByHourCard report={data.entries} />
          </div>
        </>
      );
  }
}
