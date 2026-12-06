import { t } from '@guaranix/shared';
import { Button, EmptyState, Skeleton } from '@guaranix/ui';
import { LoadError } from '@guaranix/ui/data';
import { useState } from 'react';
import { useStoreProducts } from '../../api/store';
import { ProductPicker } from './ProductPicker';
import { EMPTY_TICKET, addUnit, removeUnit, ticketLines } from './ticket';
import { TicketCard } from './TicketCard';
import { TodaySalesCard } from './TodaySalesCard';

/** Pick products on the left, settle the ticket on the right, the day's sales below. */
export function SellPanel({ onGoToProducts }: { onGoToProducts: () => void }) {
  const products = useStoreProducts();
  const [ticket, setTicket] = useState(EMPTY_TICKET);

  if (products.isPending) {
    return (
      <div aria-busy="true" className="grid gap-4 lg:grid-cols-3">
        <Skeleton className="h-72 rounded-xl lg:col-span-2" />
        <Skeleton className="h-72 rounded-xl" />
      </div>
    );
  }
  if (products.isError) {
    return <LoadError error={products.error} onRetry={() => void products.refetch()} />;
  }
  const onSale = products.data.filter((product) => product.isActive);

  return (
    <div className="flex flex-col gap-6">
      {onSale.length === 0 ? (
        <EmptyState
          framed
          title={t('admin.store.productsEmptyTitle')}
          description={t('admin.store.noProductsToSell')}
          action={
            <Button variant="secondary" onClick={onGoToProducts}>
              {t('admin.store.tabs.products')}
            </Button>
          }
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-3">
          <ProductPicker
            className="lg:col-span-2"
            products={onSale}
            ticket={ticket}
            onAdd={(product) => setTicket((current) => addUnit(current, product))}
            onRemove={(productId) => setTicket((current) => removeUnit(current, productId))}
          />
          <TicketCard
            className="lg:sticky lg:top-6"
            lines={ticketLines(ticket, onSale)}
            onClear={() => setTicket(EMPTY_TICKET)}
          />
        </div>
      )}
      <TodaySalesCard />
    </div>
  );
}
