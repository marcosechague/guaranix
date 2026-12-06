import { formatGuarani, t } from '@guaranix/shared';
import type { StoreProduct } from '@guaranix/shared/api';
import {
  Badge,
  Button,
  Card,
  type DataColumn,
  DataTable,
  EmptyState,
  IconButton,
  Skeleton,
} from '@guaranix/ui';
import { LoadError } from '@guaranix/ui/data';
import { Pencil } from 'lucide-react';
import { useStoreProducts } from '../../api/store';
import { ProductPhoto } from './ProductPhoto';

export interface ProductsPanelProps {
  /** Only managers edit products; the front desk just sees prices and stock. */
  onNew: (() => void) | undefined;
  onEdit: ((product: StoreProduct) => void) | undefined;
}

function columns(onEdit: ProductsPanelProps['onEdit']): DataColumn<StoreProduct>[] {
  const list: DataColumn<StoreProduct>[] = [
    {
      key: 'name',
      header: t('admin.store.columns.product'),
      primary: true,
      cell: (product) => (
        <span className="flex items-center gap-3">
          <ProductPhoto product={product} name={product.name} className="size-12" />
          <span className="flex flex-col">
            {product.name}
            {product.description ? (
              <span className="text-sm font-normal text-text-secondary">{product.description}</span>
            ) : null}
          </span>
        </span>
      ),
    },
    {
      key: 'price',
      header: t('admin.store.columns.price'),
      align: 'end',
      cell: (product) => <span className="tabular-nums">{formatGuarani(product.priceGs)}</span>,
    },
    {
      key: 'stock',
      header: t('admin.store.columns.stock'),
      align: 'end',
      cell: (product) => (
        <span className={product.stockQuantity === 0 ? 'text-warning' : 'tabular-nums'}>
          {product.stockQuantity === 0 ? t('admin.store.outOfStock') : product.stockQuantity}
        </span>
      ),
    },
    {
      key: 'status',
      header: t('admin.store.columns.status'),
      bare: true,
      cell: (product) => (
        <Badge tone={product.isActive ? 'success' : 'neutral'} dot>
          {product.isActive ? t('admin.store.active') : t('admin.store.inactive')}
        </Badge>
      ),
    },
  ];
  if (onEdit) {
    list.push({
      key: 'edit',
      header: '',
      align: 'end',
      bare: true,
      cell: (product) => (
        <IconButton
          label={t('admin.store.editLabel', { name: product.name })}
          onClick={() => onEdit(product)}
        >
          <Pencil aria-hidden="true" size={18} />
        </IconButton>
      ),
    });
  }
  return list;
}

export function ProductsPanel({ onNew, onEdit }: ProductsPanelProps) {
  const products = useStoreProducts();
  if (products.isPending) return <Skeleton className="h-72 rounded-xl" />;
  if (products.isError) {
    return <LoadError error={products.error} onRetry={() => void products.refetch()} />;
  }
  if (products.data.length === 0) {
    return (
      <EmptyState
        framed
        title={t('admin.store.productsEmptyTitle')}
        description={
          onNew ? t('admin.store.productsEmptyBody') : t('admin.store.productsEmptyStaff')
        }
        action={onNew ? <Button onClick={onNew}>{t('admin.store.newProduct')}</Button> : undefined}
      />
    );
  }
  return (
    <Card>
      <DataTable
        caption={t('admin.store.tabs.products')}
        columns={columns(onEdit)}
        rows={products.data}
        rowKey={(product) => product.id}
      />
    </Card>
  );
}
