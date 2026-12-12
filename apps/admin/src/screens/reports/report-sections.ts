import { t } from '@guaranix/shared';

export const REPORT_SECTIONS = ['resumen', 'clases', 'entradas', 'cobros'] as const;
export type ReportSection = (typeof REPORT_SECTIONS)[number];

export const SECTION_OPTIONS = [
  { value: 'resumen', label: t('admin.reports.sections.summary') },
  { value: 'clases', label: t('admin.reports.sections.classes') },
  { value: 'entradas', label: t('admin.reports.sections.entries') },
  { value: 'cobros', label: t('admin.reports.sections.collections') },
] as const satisfies readonly { value: ReportSection; label: string }[];

export function isReportSection(value: string | null): value is ReportSection {
  return (REPORT_SECTIONS as readonly (string | null)[]).includes(value);
}
