import { storeProductSchema, t } from '@guaranix/shared';
import type { StoreProduct } from '@guaranix/shared/api';
import {
  FormMessage,
  MoneyField,
  SegmentedControl,
  Sheet,
  SheetFormActions,
  TextAreaField,
  TextField,
  useToast,
} from '@guaranix/ui';
import { errorText } from '@guaranix/ui/data';
import { useState } from 'react';
import { useSaveStoreProduct } from '../../api/store';

export interface ProductFormSheetProps {
  product: StoreProduct | null;
  onClose: () => void;
}

export function ProductFormSheet({ product, onClose }: ProductFormSheetProps) {
  const save = useSaveStoreProduct(product?.id ?? null);
  const toast = useToast();
  const [name, setName] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [price, setPrice] = useState<number | null>(product?.priceGs ?? null);
  const [stock, setStock] = useState(String(product?.stockQuantity ?? 0));
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  const errorFor = (field: string) => (invalid.has(field) ? t('errors.invalid_input') : undefined);

  const submit = () => {
    const parsed = storeProductSchema.safeParse({
      name,
      description: description.trim() || null,
      priceGs: price ?? 0,
      stockQuantity: /^\d+$/.test(stock.trim()) ? Number(stock.trim()) : -1,
      isActive,
    });
    if (!parsed.success) {
      setInvalid(new Set(parsed.error.issues.map((issue) => String(issue.path[0]))));
      return;
    }
    setInvalid(new Set());
    save.mutate(parsed.data, {
      onSuccess: () => {
        toast.show(t('admin.store.productSaved'));
        onClose();
      },
    });
  };

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={product ? t('admin.store.editProduct') : t('admin.store.newProduct')}
      closeLabel={t('common.close')}
      footer={<SheetFormActions onSubmit={submit} pending={save.isPending} onCancel={onClose} />}
    >
      <div className="flex flex-col gap-4">
        <TextField
          label={t('admin.store.name')}
          value={name}
          error={errorFor('name')}
          onChange={(event) => setName(event.target.value)}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <MoneyField
            label={t('admin.store.price')}
            value={price}
            error={errorFor('priceGs')}
            onValueChange={setPrice}
          />
          <TextField
            label={t('admin.store.stock')}
            hint={t('admin.store.stockHint')}
            inputMode="numeric"
            value={stock}
            error={errorFor('stockQuantity')}
            onChange={(event) => setStock(event.target.value)}
          />
        </div>
        <TextAreaField
          label={t('admin.store.description')}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
        />
        <div className="flex flex-col gap-1.5">
          <span className="text-sm font-medium text-text-soft">{t('admin.store.isActive')}</span>
          <SegmentedControl
            label={t('admin.store.isActive')}
            value={isActive ? 'yes' : 'no'}
            onChange={(value) => setIsActive(value === 'yes')}
            options={[
              { value: 'yes', label: t('common.yes') },
              { value: 'no', label: t('common.no') },
            ]}
          />
        </div>
        {save.isError ? <FormMessage tone="error">{errorText(save.error)}</FormMessage> : null}
      </div>
    </Sheet>
  );
}
