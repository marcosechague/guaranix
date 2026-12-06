import { formatGuarani, t } from '@guaranix/shared';
import type { StoreProduct } from '@guaranix/shared/api';
import { Card, QuantityStepper, classNames } from '@guaranix/ui';
import { ProductPhoto } from './ProductPhoto';
import type { Ticket } from './ticket';

export interface ProductPickerProps {
  products: readonly StoreProduct[];
  ticket: Ticket;
  onAdd: (product: StoreProduct) => void;
  onRemove: (productId: string) => void;
  className?: string;
}

export function ProductPicker({
  products,
  ticket,
  onAdd,
  onRemove,
  className,
}: ProductPickerProps) {
  return (
    <section
      aria-label={t('admin.store.sellHint')}
      className={classNames('flex flex-col gap-3', className)}
    >
      <p className="text-sm text-text-secondary">{t('admin.store.sellHint')}</p>
      <ul className="grid grid-cols-2 gap-3 xl:grid-cols-3">
        {products.map((product) => {
          const quantity = ticket.get(product.id) ?? 0;
          const empty = product.stockQuantity === 0;
          return (
            <Card
              as="li"
              key={product.id}
              spacing="compact"
              className={classNames(quantity > 0 && 'border-accent', empty && 'opacity-70')}
            >
              <ProductPhoto product={product} name={product.name} className="aspect-video w-full" />
              <div className="flex flex-col gap-0.5">
                <span className="font-semibold">{product.name}</span>
                <span className="font-display text-xl font-bold tabular-nums">
                  {formatGuarani(product.priceGs)}
                </span>
                <span
                  className={classNames('text-sm', empty ? 'text-warning' : 'text-text-secondary')}
                >
                  {empty
                    ? t('admin.store.outOfStock')
                    : t('admin.store.stockLeft', { count: product.stockQuantity - quantity })}
                </span>
              </div>
              <QuantityStepper
                value={quantity}
                max={product.stockQuantity}
                onIncrement={() => onAdd(product)}
                onDecrement={() => onRemove(product.id)}
                incrementLabel={t('admin.store.add', { name: product.name })}
                decrementLabel={t('admin.store.remove', { name: product.name })}
                valueLabel={t('admin.store.quantity', { count: quantity })}
              />
            </Card>
          );
        })}
      </ul>
    </section>
  );
}
