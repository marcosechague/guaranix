import { t } from '@guaranix/shared';
import type { ClassReport } from '@guaranix/shared/api';
import { ChartCard, RankedBarList } from '@guaranix/ui';
import { percent } from './report-period';

/** Disciplines side by side: which one people choose and how full it runs. */
export function ProgramsCard({ report }: { report: ClassReport }) {
  const most = Math.max(1, ...report.programs.map((program) => program.attended));
  return (
    <ChartCard title={t('admin.reports.programs.title')} hint={t('admin.reports.programs.hint')}>
      {report.programs.length === 0 ? (
        <p className="text-sm text-text-secondary">{t('admin.reports.slots.empty')}</p>
      ) : (
        <RankedBarList
          label={t('admin.reports.programs.title')}
          items={report.programs.map((program) => ({
            key: program.programName,
            label: program.programName,
            dotColor: program.programColor,
            value: percent(program.occupancyRate),
            ratio: program.attended / most,
            detail: t('admin.reports.programs.row', {
              attended: program.attended,
              average: String(program.averageAttended).replace('.', ','),
            }),
          }))}
        />
      )}
    </ChartCard>
  );
}
