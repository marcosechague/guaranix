import { addDays, zonedInstant } from '@guaranix/shared';
import type { StorePaymentMethod } from '@guaranix/shared/domain';
import { STORE_PAYMENT_METHODS } from '@guaranix/shared/domain';
import { and, asc, desc, eq, gte, inArray, lt, type SQL } from 'drizzle-orm';
import { members, storeSaleItems, storeSales } from '@guaranix/db/schema';
import { currentBox } from './box-calendar';
import { FRONT_DESK_ROLES, assertRole, type ServiceContext } from './context';
import { notFound, unprocessable } from './errors';
import { assertStoreEnabled } from './store-products';

/** A month of sales is plenty for one screen; longer ranges belong in a report. */
const MAX_RANGE_DAYS = 62;

async function salesWhere(context: ServiceContext, where: SQL | undefined) {
  const rows = await context.transaction
    .select({
      id: storeSales.id,
      memberId: storeSales.memberId,
      firstName: members.firstName,
      lastName: members.lastName,
      paymentMethod: storeSales.paymentMethod,
      reference: storeSales.reference,
      totalGs: storeSales.totalGs,
      chargeId: storeSales.chargeId,
      status: storeSales.status,
      soldAt: storeSales.soldAt,
    })
    .from(storeSales)
    .leftJoin(members, eq(members.id, storeSales.memberId))
    .where(where)
    .orderBy(desc(storeSales.soldAt));
  const items =
    rows.length === 0
      ? []
      : await context.transaction
          .select({
            saleId: storeSaleItems.saleId,
            productId: storeSaleItems.productId,
            productName: storeSaleItems.productName,
            quantity: storeSaleItems.quantity,
            unitPriceGs: storeSaleItems.unitPriceGs,
          })
          .from(storeSaleItems)
          .where(
            inArray(
              storeSaleItems.saleId,
              rows.map((row) => row.id),
            ),
          )
          .orderBy(asc(storeSaleItems.createdAt), asc(storeSaleItems.productName));
  return rows.map(({ firstName, lastName, ...sale }) => ({
    ...sale,
    memberName: firstName ? `${firstName} ${lastName ?? ''}`.trim() : null,
    items: items
      .filter((item) => item.saleId === sale.id)
      .map((item) => ({
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unitPriceGs: item.unitPriceGs,
      })),
  }));
}

export type StoreSaleView = Awaited<ReturnType<typeof salesWhere>>[number];

export async function getStoreSale(
  context: ServiceContext,
  saleId: string,
): Promise<StoreSaleView> {
  const [sale] = await salesWhere(context, eq(storeSales.id, saleId));
  if (!sale) throw notFound('store_sale');
  return sale;
}

/** Completed sales added up per way of paying, for the day's cash count. */
export function storeTotals(sales: StoreSaleView[]): Record<StorePaymentMethod, number> {
  const totals = Object.fromEntries(STORE_PAYMENT_METHODS.map((method) => [method, 0])) as Record<
    StorePaymentMethod,
    number
  >;
  for (const sale of sales) {
    if (sale.status === 'completed') totals[sale.paymentMethod] += sale.totalGs;
  }
  return totals;
}

/** Sales between two box-local dates, both included, newest first. */
export async function listStoreSales(context: ServiceContext, range: { from: string; to: string }) {
  assertRole(context.auth.role, FRONT_DESK_ROLES);
  await assertStoreEnabled(context);
  if (range.to < range.from || addDays(range.from, MAX_RANGE_DAYS) < range.to) {
    throw unprocessable('date_range_invalid');
  }
  const { timezone } = await currentBox(context);
  const sales = await salesWhere(
    context,
    and(
      gte(storeSales.soldAt, zonedInstant(range.from, '00:00', timezone)),
      lt(storeSales.soldAt, zonedInstant(addDays(range.to, 1), '00:00', timezone)),
    ),
  );
  return { sales, totals: storeTotals(sales) };
}
