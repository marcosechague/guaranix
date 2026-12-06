import { storeProducts, storeSaleItems, storeSales } from '../schema';
import type { ScopedTransaction } from '../scope';

const PRODUCTS = [
  { name: 'Agua mineral 500 ml', priceGs: 7_000, stockQuantity: 48 },
  { name: 'Bebida isotónica', priceGs: 12_000, stockQuantity: 24 },
  { name: 'Barra de proteína', priceGs: 18_000, stockQuantity: 15 },
  { name: 'Remera del box', priceGs: 120_000, stockQuantity: 6, description: 'Talles S a XL' },
  { name: 'Muñequeras', priceGs: 85_000, stockQuantity: 0 },
] as const;

/** A shelf for the store screen and today's first sale; the founders plan includes the store. */
export async function seedShowcaseStore(
  transaction: ScopedTransaction,
  options: { boxId: string; staffUserId: string; soldAt: Date },
) {
  const { boxId, staffUserId, soldAt } = options;
  const rows = await transaction
    .insert(storeProducts)
    .values(PRODUCTS.map((product) => ({ ...product, boxId })))
    .returning();
  const water = rows[0];
  if (!water) return;
  const [sale] = await transaction
    .insert(storeSales)
    .values({
      boxId,
      paymentMethod: 'cash',
      totalGs: water.priceGs * 2,
      soldAt,
      soldByUserId: staffUserId,
    })
    .returning({ id: storeSales.id });
  if (!sale) return;
  await transaction.insert(storeSaleItems).values({
    boxId,
    saleId: sale.id,
    productId: water.id,
    productName: water.name,
    quantity: 2,
    unitPriceGs: water.priceGs,
  });
}
