import { asc, desc, eq } from 'drizzle-orm';
import type { z } from 'zod';
import { storeProducts } from '@guaranix/db/schema';
import type { storeProductSchema } from '@guaranix/shared/schemas';
import { diff, recordAudit } from './audit';
import { FRONT_DESK_ROLES, MANAGER_ROLES, assertRole, type ServiceContext } from './context';
import { notFound } from './errors';
import { assertFeatureAvailable } from './feature-access';

export type StoreProductInput = z.output<typeof storeProductSchema>;
export type StoreProductRow = typeof storeProducts.$inferSelect;

/** Every store call checks the plan first: turning the feature off closes the store at once. */
export async function assertStoreEnabled(context: ServiceContext): Promise<void> {
  await assertFeatureAvailable(context, 'store');
}

export function productView(row: StoreProductRow) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    priceGs: row.priceGs,
    stockQuantity: row.stockQuantity,
    isActive: row.isActive,
    // The file name is a fresh UUID per upload: a cache key that changes with the photo.
    photoVersion: row.photoFileKey?.split('/').pop()?.split('.')[0] ?? null,
  };
}

export type StoreProductView = ReturnType<typeof productView>;

/** Products on sale first, then retired ones, each alphabetically. */
export async function listStoreProducts(context: ServiceContext): Promise<StoreProductView[]> {
  assertRole(context.auth.role, FRONT_DESK_ROLES);
  await assertStoreEnabled(context);
  const rows = await context.transaction
    .select()
    .from(storeProducts)
    .orderBy(desc(storeProducts.isActive), asc(storeProducts.name));
  return rows.map(productView);
}

export async function getProduct(
  context: ServiceContext,
  productId: string,
): Promise<StoreProductRow> {
  const [row] = await context.transaction
    .select()
    .from(storeProducts)
    .where(eq(storeProducts.id, productId));
  if (!row) throw notFound('store_product');
  return row;
}

export async function createStoreProduct(
  context: ServiceContext,
  input: StoreProductInput,
): Promise<StoreProductView> {
  assertRole(context.auth.role, MANAGER_ROLES);
  await assertStoreEnabled(context);
  const [row] = await context.transaction
    .insert(storeProducts)
    .values({ ...input, boxId: context.auth.boxId })
    .returning();
  if (!row) throw new Error('Store product insert returned no row');
  await recordAudit(context, {
    action: 'store_product.created',
    entityType: 'store_product',
    entityId: row.id,
    changes: { priceGs: row.priceGs, stockQuantity: row.stockQuantity },
  });
  return productView(row);
}

/** Price changes only affect new sales: each sale line keeps the price it was sold at. */
export async function updateStoreProduct(
  context: ServiceContext,
  productId: string,
  input: StoreProductInput,
): Promise<StoreProductView> {
  assertRole(context.auth.role, MANAGER_ROLES);
  await assertStoreEnabled(context);
  const before = await getProduct(context, productId);
  const [row] = await context.transaction
    .update(storeProducts)
    .set({ ...input, updatedAt: context.now })
    .where(eq(storeProducts.id, productId))
    .returning();
  if (!row) throw notFound('store_product');
  const changes = diff(before, input);
  if (Object.keys(changes).length > 0) {
    await recordAudit(context, {
      action: 'store_product.updated',
      entityType: 'store_product',
      entityId: row.id,
      changes,
    });
  }
  return productView(row);
}
