import { t } from '@guaranix/shared';
import { Button, Page, PageHeader, TabBar, tabId, tabPanelId } from '@guaranix/ui';
import { useBoxClock } from '@guaranix/ui/data';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { canManage } from '../../lib/roles';
import { ProductFormSheet } from './ProductFormSheet';
import { ProductsPanel } from './ProductsPanel';
import { SellPanel } from './SellPanel';
import type { StoreProduct } from '@guaranix/shared/api';

type Tab = 'sell' | 'products';
type Editing = { product: StoreProduct | null } | null;

const ID_PREFIX = 'store';
const TABS = [
  { value: 'sell', label: t('admin.store.tabs.sell') },
  { value: 'products', label: t('admin.store.tabs.products') },
] as const;

/** Counter sales and the products behind them. Only reachable when the box's plan includes it. */
export function StoreScreen() {
  const { role } = useBoxClock();
  const manager = canManage(role);
  const [tab, setTab] = useState<Tab>('sell');
  const [editing, setEditing] = useState<Editing>(null);
  const openNew = manager ? () => setEditing({ product: null }) : undefined;

  return (
    <Page layout="panel">
      <PageHeader
        size="large"
        title={t('admin.store.title')}
        subtitle={t('admin.store.subtitle')}
        actions={
          openNew ? (
            <Button variant={tab === 'products' ? 'primary' : 'secondary'} onClick={openNew}>
              <Plus aria-hidden="true" size={18} />
              {t('admin.store.newProduct')}
            </Button>
          ) : null
        }
      />
      <TabBar
        label={t('admin.store.title')}
        idPrefix={ID_PREFIX}
        tabs={TABS}
        value={tab}
        onChange={setTab}
      />
      <div role="tabpanel" id={tabPanelId(ID_PREFIX, tab)} aria-labelledby={tabId(ID_PREFIX, tab)}>
        {tab === 'sell' ? <SellPanel onGoToProducts={() => setTab('products')} /> : null}
        {tab === 'products' ? (
          <ProductsPanel
            onNew={openNew}
            onEdit={manager ? (product) => setEditing({ product }) : undefined}
          />
        ) : null}
      </div>
      {editing ? (
        <ProductFormSheet
          key={editing.product?.id ?? 'new'}
          product={editing.product}
          onClose={() => setEditing(null)}
        />
      ) : null}
    </Page>
  );
}
