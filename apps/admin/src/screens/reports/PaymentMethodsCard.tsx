import { formatGuarani, t } from '@guaranix/shared';
import type { CollectionReport } from '@guaranix/shared/api';
import { ChartCard, RankedBarList } from '@guaranix/ui';
import { percent } from './report-period';

/** Cash, transfer, QR or card: where the period's money came from. */
export function PaymentMethodsCard({ report }: { report: CollectionReport }) {
  if (report.collectedGs === 0) return null;
  return (
    <ChartCard
      title={t('admin.reports.collections.methodsTitle')}
      hint={t('admin.reports.collections.methodsHint')}
    >
      <RankedBarList
        label={t('admin.reports.collections.methodsTitle')}
        items={report.byMethod.map((row) => ({
          key: row.method,
          label: t(`payments.methods.${row.method}`),
          value: percent(row.amountGs / report.collectedGs),
          ratio: row.amountGs / report.collectedGs,
          detail: t('admin.reports.collections.methodRow', {
            amount: formatGuarani(row.amountGs),
            count: row.payments,
          }),
        }))}
      />
    </ChartCard>
  );
}
