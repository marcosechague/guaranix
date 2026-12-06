import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { charges } from './billing';
import { storePaymentMethodEnum, storeSaleStatusEnum } from './enums';
import { members } from './people';
import { users } from './platform';
import { sameBoxReference, tenantColumns, tenantIsolationPolicy, tenantKey } from './tenant';

/** Something the box sells at the counter (decision 0019). Retired, never deleted: old tickets point at it. */
export const storeProducts = pgTable(
  'store_products',
  {
    ...tenantColumns(),
    name: text().notNull(),
    description: text(),
    priceGs: integer().notNull(),
    stockQuantity: integer().notNull().default(0),
    isActive: boolean().notNull().default(true),
    /** R2 key of the product photo, always under the box's own prefix. */
    photoFileKey: text(),
  },
  (table) => [
    tenantKey('store_products', table.boxId, table.id),
    check('store_products_price_positive', sql`${table.priceGs} > 0`),
    // The last line of defence against overselling: a concurrent sale that would go below zero fails.
    check('store_products_stock_non_negative', sql`${table.stockQuantity} >= 0`),
    tenantIsolationPolicy(table.boxId),
  ],
);

/**
 * One counter sale. Paid on the spot (cash, transfer) or added to what the
 * member owes as a charge, which they then pay like their fee.
 */
export const storeSales = pgTable(
  'store_sales',
  {
    ...tenantColumns(),
    memberId: uuid(),
    paymentMethod: storePaymentMethodEnum().notNull(),
    reference: text(),
    totalGs: integer().notNull(),
    chargeId: uuid(),
    status: storeSaleStatusEnum().notNull().default('completed'),
    soldAt: timestamp({ withTimezone: true }).notNull(),
    soldByUserId: uuid()
      .notNull()
      .references(() => users.id),
    voidedAt: timestamp({ withTimezone: true }),
    voidedByUserId: uuid().references(() => users.id),
  },
  (table) => [
    tenantKey('store_sales', table.boxId, table.id),
    sameBoxReference(
      'store_sales_member_fk',
      [table.boxId, table.memberId],
      [members.boxId, members.id],
    ),
    sameBoxReference(
      'store_sales_charge_fk',
      [table.boxId, table.chargeId],
      [charges.boxId, charges.id],
    ),
    index('store_sales_box_id_sold_at_idx').on(table.boxId, table.soldAt),
    check('store_sales_total_positive', sql`${table.totalGs} > 0`),
    check(
      'store_sales_member_charge_consistent',
      sql`(${table.paymentMethod} = 'member_charge') = (${table.chargeId} is not null)
        and (${table.paymentMethod} <> 'member_charge' or ${table.memberId} is not null)`,
    ),
    check(
      'store_sales_void_consistent',
      sql`(${table.status} = 'void') = (${table.voidedAt} is not null)`,
    ),
    tenantIsolationPolicy(table.boxId),
  ],
);

/** A line of a sale, with the name and price frozen at the moment it was sold. */
export const storeSaleItems = pgTable(
  'store_sale_items',
  {
    ...tenantColumns(),
    saleId: uuid().notNull(),
    productId: uuid().notNull(),
    productName: text().notNull(),
    quantity: integer().notNull(),
    unitPriceGs: integer().notNull(),
  },
  (table) => [
    tenantKey('store_sale_items', table.boxId, table.id),
    sameBoxReference(
      'store_sale_items_sale_fk',
      [table.boxId, table.saleId],
      [storeSales.boxId, storeSales.id],
    ),
    sameBoxReference(
      'store_sale_items_product_fk',
      [table.boxId, table.productId],
      [storeProducts.boxId, storeProducts.id],
    ),
    index('store_sale_items_sale_id_idx').on(table.saleId),
    check('store_sale_items_quantity_positive', sql`${table.quantity} > 0`),
    check('store_sale_items_price_positive', sql`${table.unitPriceGs} > 0`),
    tenantIsolationPolicy(table.boxId),
  ],
);
