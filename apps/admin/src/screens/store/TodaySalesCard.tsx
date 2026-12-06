import { STORE_PAYMENT_METHODS, formatGuarani, formatTimeIn, t } from '@guaranix/shared';
import type { StoreSale } from '@guaranix/shared/api';
import { Badge, Button, Card, Skeleton, StatTile, classNames, useToast } from '@guaranix/ui';
import { LoadError, errorText, useBoxClock } from '@guaranix/ui/data';
import { canManage } from '../../lib/roles';
import { useStoreSales, useVoidStoreSale } from '../../api/store';

function SaleRow({ sale, onVoid }: { sale: StoreSale; onVoid: (() => void) | undefined }) {
  const { timeZone } = useBoxClock();
  const voided = sale.status === 'void';
  return (
    <li className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
      <div className={classNames('flex min-w-0 flex-col gap-0.5', voided && 'opacity-60')}>
        <span className="font-semibold">
          {sale.memberName ?? t('admin.store.walkIn')}
          <span className="font-normal text-text-secondary">
            {' · '}
            {formatTimeIn(timeZone, sale.soldAt)}
          </span>
        </span>
        <span className="text-sm text-text-secondary">
          {sale.items.map((item) => `${item.quantity} × ${item.productName}`).join(', ')}
        </span>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="outline">{t(`admin.store.methods.${sale.paymentMethod}`)}</Badge>
        {voided ? <Badge tone="warning">{t('admin.store.voided')}</Badge> : null}
        <span
          className={classNames(
            'font-display font-bold tabular-nums',
            voided && 'text-text-secondary line-through',
          )}
        >
          {formatGuarani(sale.totalGs)}
        </span>
        {onVoid && !voided ? (
          <Button
            variant="ghost"
            onClick={onVoid}
            aria-label={t('admin.store.voidLabel', { amount: formatGuarani(sale.totalGs) })}
            className="text-warning"
          >
            {t('admin.store.void')}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

/** The day's sales and how much came in each way, for closing the till. */
export function TodaySalesCard() {
  const { today, role } = useBoxClock();
  const sales = useStoreSales(today, today);
  const voidSale = useVoidStoreSale();
  const toast = useToast();
  const manager = canManage(role);

  const onVoid = (sale: StoreSale) =>
    voidSale.mutate(sale.id, {
      onSuccess: () => toast.show(t('admin.store.voidDone')),
      onError: (error) => toast.show(errorText(error), 'error'),
    });

  return (
    <Card>
      <h2 className="font-display text-lg font-bold">{t('admin.store.todayTitle')}</h2>
      {sales.isPending ? (
        <Skeleton className="h-40 rounded-lg" />
      ) : sales.isError ? (
        <LoadError error={sales.error} onRetry={() => void sales.refetch()} />
      ) : (
        <>
          <div aria-label={t('admin.store.totalsLabel')} className="grid gap-3 sm:grid-cols-3">
            {STORE_PAYMENT_METHODS.map((method) => (
              <StatTile
                key={method}
                size="md"
                labelFirst
                label={t(`admin.store.methods.${method}`)}
                value={formatGuarani(sales.data.totals[method])}
              />
            ))}
          </div>
          {sales.data.sales.length === 0 ? (
            <p className="text-sm text-text-secondary">{t('admin.store.todayEmpty')}</p>
          ) : (
            <ul className="flex flex-col divide-y divide-divider">
              {sales.data.sales.map((sale) => (
                <SaleRow
                  key={sale.id}
                  sale={sale}
                  onVoid={manager ? () => onVoid(sale) : undefined}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </Card>
  );
}
