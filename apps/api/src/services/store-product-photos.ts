import { eq } from 'drizzle-orm';
import { storeProducts } from '@guaranix/db/schema';
import { STORE_PHOTO_MAX_BYTES, type STORE_PHOTO_CONTENT_TYPES } from '@guaranix/shared/schemas';
import type { FileStorage, StoredFile } from '../integrations/file-storage';
import { recordAudit } from './audit';
import { FRONT_DESK_ROLES, MANAGER_ROLES, assertRole, type ServiceContext } from './context';
import { notFound, unprocessable } from './errors';
import { sniffReceiptType } from './receipts';
import {
  assertStoreEnabled,
  getProduct,
  productView,
  type StoreProductView,
} from './store-products';

const PHOTO_EXTENSIONS: Record<(typeof STORE_PHOTO_CONTENT_TYPES)[number], string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const photoFolder = (context: ServiceContext) => `boxes/${context.auth.boxId}/store-products/`;

/**
 * Points the product at a new photo (or none) and deletes the old file. The
 * audit entry keeps the old key, so the change stays traceable after it is gone.
 */
async function replacePhoto(
  context: ServiceContext,
  files: FileStorage,
  productId: string,
  fileKey: string | null,
): Promise<StoreProductView> {
  const before = await getProduct(context, productId);
  const [row] = await context.transaction
    .update(storeProducts)
    .set({ photoFileKey: fileKey, updatedAt: context.now })
    .where(eq(storeProducts.id, productId))
    .returning();
  if (!row) throw notFound('store_product');
  await recordAudit(context, {
    action: fileKey ? 'store_product.photo_updated' : 'store_product.photo_removed',
    entityType: 'store_product',
    entityId: productId,
    changes: { photoFileKey: { from: before.photoFileKey, to: fileKey } },
  });
  const previousKey = before.photoFileKey;
  // Only ever delete files under this box's folder, whatever the column holds.
  if (previousKey && previousKey !== fileKey && previousKey.startsWith(photoFolder(context))) {
    await files.delete(previousKey);
  }
  return productView(row);
}

/** The type comes from the first bytes, never from what the browser says. */
export async function storeProductPhoto(
  context: ServiceContext,
  files: FileStorage,
  productId: string,
  bytes: ArrayBuffer,
): Promise<StoreProductView> {
  assertRole(context.auth.role, MANAGER_ROLES);
  await assertStoreEnabled(context);
  await getProduct(context, productId);
  if (bytes.byteLength === 0) throw unprocessable('store_photo_empty');
  if (bytes.byteLength > STORE_PHOTO_MAX_BYTES) throw unprocessable('store_photo_too_large');
  const contentType = sniffReceiptType(new Uint8Array(bytes, 0, Math.min(bytes.byteLength, 16)));
  if (!contentType || contentType === 'application/pdf') throw unprocessable('store_photo_type');
  const fileKey = `${photoFolder(context)}${productId}/${crypto.randomUUID()}.${PHOTO_EXTENSIONS[contentType]}`;
  await files.put(fileKey, bytes, contentType);
  return replacePhoto(context, files, productId, fileKey);
}

export async function removeProductPhoto(
  context: ServiceContext,
  files: FileStorage,
  productId: string,
): Promise<StoreProductView> {
  assertRole(context.auth.role, MANAGER_ROLES);
  await assertStoreEnabled(context);
  return replacePhoto(context, files, productId, null);
}

/** The key is never taken from the client: it is whatever the product row points at. */
export async function readProductPhoto(
  context: ServiceContext,
  files: FileStorage,
  productId: string,
): Promise<StoredFile> {
  assertRole(context.auth.role, FRONT_DESK_ROLES);
  await assertStoreEnabled(context);
  const { photoFileKey } = await getProduct(context, productId);
  if (!photoFileKey) throw notFound('store_photo');
  const file = await files.get(photoFileKey);
  if (!file) throw notFound('store_photo');
  return file;
}
