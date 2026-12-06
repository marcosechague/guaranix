import { t } from '@guaranix/shared';
import type { StoreProduct } from '@guaranix/shared/api';
import { classNames } from '@guaranix/ui';
import { ShoppingBag } from 'lucide-react';
import { useProductPhotoUrl } from '../../api/store';

export interface ProductPhotoProps {
  /** Null while creating one: then only the preview can show. */
  product: StoreProduct | null;
  /** For the image's alt text. */
  name: string;
  /** A local preview (a photo just picked) wins over the saved one. */
  previewUrl?: string | null | undefined;
  className?: string;
}

/** The product's photo, or a quiet placeholder so cards keep the same shape. */
export function ProductPhoto({ product, name, previewUrl, className }: ProductPhotoProps) {
  const savedUrl = useProductPhotoUrl(product);
  // `undefined`: show the saved photo; `null`: the form is about to remove it.
  const url = previewUrl === undefined ? savedUrl : previewUrl;
  return (
    <div
      className={classNames(
        'flex shrink-0 items-center justify-center overflow-hidden rounded-lg bg-surface-sunken',
        className,
      )}
    >
      {url ? (
        <img
          src={url}
          alt={t('admin.store.photoAlt', { name })}
          className="size-full object-cover"
        />
      ) : (
        <ShoppingBag
          aria-hidden="true"
          size={24}
          strokeWidth={1.5}
          className="text-text-secondary"
        />
      )}
    </div>
  );
}
