import { STORE_PHOTO_CONTENT_TYPES, storeProductSchema, t } from '@guaranix/shared';
import type { StoreProduct } from '@guaranix/shared/api';
import {
  Button,
  FileField,
  FormMessage,
  MoneyField,
  SegmentedControl,
  Sheet,
  SheetFormActions,
  TextAreaField,
  TextField,
  useToast,
} from '@guaranix/ui';
import { errorText, useObjectUrl } from '@guaranix/ui/data';
import { Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useSaveProductPhoto, useSaveStoreProduct } from '../../api/store';
import { ProductPhoto } from './ProductPhoto';

export interface ProductFormSheetProps {
  product: StoreProduct | null;
  onClose: () => void;
}

export function ProductFormSheet({ product, onClose }: ProductFormSheetProps) {
  const save = useSaveStoreProduct(product?.id ?? null);
  const savePhoto = useSaveProductPhoto();
  const toast = useToast();
  const [name, setName] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [price, setPrice] = useState<number | null>(product?.priceGs ?? null);
  const [stock, setStock] = useState(String(product?.stockQuantity ?? 0));
  const [isActive, setIsActive] = useState(product?.isActive ?? true);
  /** Null keeps the saved photo; a file replaces it; 'remove' takes it away. */
  const [photo, setPhoto] = useState<File | 'remove' | null>(null);
  const pickedUrl = useObjectUrl(photo instanceof File ? photo : undefined);
  const previewUrl = photo === 'remove' ? null : photo ? pickedUrl : undefined;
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
      onSuccess: (saved) => {
        if (!photo) {
          toast.show(t('admin.store.productSaved'));
          onClose();
          return;
        }
        // The product is saved either way; a failed photo only needs another try.
        savePhoto.mutate(
          { productId: saved.id, photo },
          {
            onSuccess: () => toast.show(t('admin.store.productSaved')),
            onError: () => toast.show(t('admin.store.photoSaveFailed'), 'error'),
            onSettled: onClose,
          },
        );
      },
    });
  };
  const hasPhoto = photo instanceof File || (photo === null && product?.photoVersion != null);

  return (
    <Sheet
      open
      onOpenChange={(open) => !open && onClose()}
      title={product ? t('admin.store.editProduct') : t('admin.store.newProduct')}
      closeLabel={t('common.close')}
      footer={
        <SheetFormActions
          onSubmit={submit}
          pending={save.isPending || savePhoto.isPending}
          onCancel={onClose}
        />
      }
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
          <ProductPhoto product={product} name={name} previewUrl={previewUrl} className="size-28" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <FileField
              label={t('admin.store.photo')}
              prompt={t('admin.store.photoPrompt')}
              hint={
                photo === 'remove' ? t('admin.store.photoWillRemove') : t('admin.store.photoHint')
              }
              accept={STORE_PHOTO_CONTENT_TYPES.join(',')}
              value={photo instanceof File ? photo : null}
              onChange={(file) => setPhoto(file)}
            />
            {hasPhoto ? (
              <Button variant="ghost" className="self-start" onClick={() => setPhoto('remove')}>
                <Trash2 aria-hidden="true" size={18} strokeWidth={1.75} />
                {t('admin.store.photoRemove')}
              </Button>
            ) : null}
          </div>
        </div>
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
