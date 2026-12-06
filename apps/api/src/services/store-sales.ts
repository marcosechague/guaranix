import { and, asc, eq, gte, inArray, sql } from 'drizzle-orm';
import type { z } from 'zod';
import {
  charges,
  memberPlans,
  storeProducts,
  storeSaleItems,
  storeSales,
} from '@guaranix/db/schema';
import { t } from '@guaranix/shared';
import type { storeSaleSchema } from '@guaranix/shared/schemas';
import { recordAudit } from './audit';
import { boxToday } from './box-calendar';
import { getCharge, voidCharge } from './charges';
import { FRONT_DESK_ROLES, MANAGER_ROLES, assertRole, type ServiceContext } from './context';
import { conflict, notFound, unprocessable } from './errors';
import { getMember } from './members';
import { getStoreSale, type StoreSaleView } from './store-sale-views';
import { assertStoreEnabled } from './store-products';

export type StoreSaleInput = z.output<typeof storeSaleSchema>;

/** Same cap as a charge description typed by hand. */
const CHARGE_DESCRIPTION_MAX = 200;

interface SaleLine {
  productId: string;
  productName: string;
  quantity: number;
  unitPriceGs: number;
}

/** The products of the ticket, at today's price. Retired products can't be sold. */
async function priceLines(context: ServiceContext, input: StoreSaleInput): Promise<SaleLine[]> {
  const ids = input.items.map((item) => item.productId);
  const rows = await context.transaction
    .select()
    .from(storeProducts)
    .where(inArray(storeProducts.id, ids));
  const byId = new Map(rows.map((row) => [row.id, row]));
  return input.items.map((item) => {
    const product = byId.get(item.productId);
    if (!product) throw notFound('store_product');
    if (!product.isActive) throw unprocessable('store_product_inactive');
    return {
      productId: product.id,
      productName: product.name,
      quantity: item.quantity,
      unitPriceGs: product.priceGs,
    };
  });
}

/**
 * Takes the units off the shelf. The `stock >= quantity` guard runs in the same
 * statement, so two counters selling the last unit at once can't both succeed.
 */
async function takeStock(context: ServiceContext, lines: SaleLine[]): Promise<void> {
  for (const line of lines) {
    const [updated] = await context.transaction
      .update(storeProducts)
      .set({
        stockQuantity: sql`${storeProducts.stockQuantity} - ${line.quantity}`,
        updatedAt: context.now,
      })
      .where(
        and(eq(storeProducts.id, line.productId), gte(storeProducts.stockQuantity, line.quantity)),
      )
      .returning({ id: storeProducts.id });
    if (!updated) throw conflict('store_out_of_stock');
  }
}

async function returnStock(context: ServiceContext, saleId: string): Promise<void> {
  const lines = await context.transaction
    .select({ productId: storeSaleItems.productId, quantity: storeSaleItems.quantity })
    .from(storeSaleItems)
    .where(eq(storeSaleItems.saleId, saleId));
  for (const line of lines) {
    await context.transaction
      .update(storeProducts)
      .set({
        stockQuantity: sql`${storeProducts.stockQuantity} + ${line.quantity}`,
        updatedAt: context.now,
      })
      .where(eq(storeProducts.id, line.productId));
  }
}

/**
 * "Charge it to the fee": the purchase falls due with the member's next open
 * charge, or when their current plan ends, so it is paid together with the
 * fee instead of making them a debtor tomorrow. With neither, it is due today.
 */
export async function storeChargeDueOn(
  context: ServiceContext,
  memberId: string,
  today: string,
): Promise<string> {
  const [nextCharge] = await context.transaction
    .select({ dueOn: charges.dueOn })
    .from(charges)
    .where(
      and(eq(charges.memberId, memberId), eq(charges.status, 'open'), gte(charges.dueOn, today)),
    )
    .orderBy(asc(charges.dueOn))
    .limit(1);
  if (nextCharge) return nextCharge.dueOn;
  const [plan] = await context.transaction
    .select({ endsOn: memberPlans.endsOn })
    .from(memberPlans)
    .where(
      and(
        eq(memberPlans.memberId, memberId),
        eq(memberPlans.status, 'active'),
        gte(memberPlans.endsOn, today),
      ),
    )
    .orderBy(asc(memberPlans.endsOn))
    .limit(1);
  return plan?.endsOn ?? today;
}

function chargeDescription(lines: SaleLine[]): string {
  const items = lines.map((line) => `${line.quantity} × ${line.productName}`).join(', ');
  const text = t('store.chargeDescription', { items });
  return text.length > CHARGE_DESCRIPTION_MAX
    ? `${text.slice(0, CHARGE_DESCRIPTION_MAX - 1)}…`
    : text;
}

async function addCharge(
  context: ServiceContext,
  memberId: string,
  lines: SaleLine[],
  totalGs: number,
): Promise<string> {
  const dueOn = await storeChargeDueOn(context, memberId, await boxToday(context));
  const [charge] = await context.transaction
    .insert(charges)
    .values({
      boxId: context.auth.boxId,
      memberId,
      description: chargeDescription(lines),
      amountGs: totalGs,
      dueOn,
    })
    .returning({ id: charges.id });
  if (!charge) throw new Error('Store charge insert returned no row');
  return charge.id;
}

/** A counter sale: takes the stock and, when charged to a member, adds what they owe. */
export async function createStoreSale(
  context: ServiceContext,
  input: StoreSaleInput,
): Promise<StoreSaleView> {
  assertRole(context.auth.role, FRONT_DESK_ROLES);
  await assertStoreEnabled(context);
  if (input.paymentMethod === 'member_charge' && !input.memberId) {
    throw unprocessable('member_required');
  }
  if (input.memberId) await getMember(context, input.memberId);
  const lines = await priceLines(context, input);
  await takeStock(context, lines);
  const totalGs = lines.reduce((total, line) => total + line.quantity * line.unitPriceGs, 0);
  const chargeId =
    input.paymentMethod === 'member_charge' && input.memberId
      ? await addCharge(context, input.memberId, lines, totalGs)
      : null;
  const [sale] = await context.transaction
    .insert(storeSales)
    .values({
      boxId: context.auth.boxId,
      memberId: input.memberId,
      paymentMethod: input.paymentMethod,
      reference: input.paymentMethod === 'bank_transfer' ? input.reference : null,
      totalGs,
      chargeId,
      soldAt: context.now,
      soldByUserId: context.auth.userId,
    })
    .returning({ id: storeSales.id });
  if (!sale) throw new Error('Store sale insert returned no row');
  await context.transaction
    .insert(storeSaleItems)
    .values(lines.map((line) => ({ ...line, boxId: context.auth.boxId, saleId: sale.id })));
  await recordAudit(context, {
    action: 'store_sale.created',
    entityType: 'store_sale',
    entityId: sale.id,
    changes: { totalGs, paymentMethod: input.paymentMethod, chargeId },
  });
  return getStoreSale(context, sale.id);
}

/**
 * Undoes a sale typed by mistake: the units go back on the shelf and, if it was
 * charged to a member, the charge is voided. A charge the member already paid
 * (even in part) blocks it: that money has to be sorted out in Cobros first.
 */
export async function voidStoreSale(
  context: ServiceContext,
  saleId: string,
): Promise<StoreSaleView> {
  assertRole(context.auth.role, MANAGER_ROLES);
  await assertStoreEnabled(context);
  const sale = await getStoreSale(context, saleId);
  if (sale.status !== 'completed') throw unprocessable('store_sale_not_completed');
  if (sale.chargeId) {
    const charge = await getCharge(context, sale.chargeId);
    if (charge.status === 'paid') throw conflict('charge_has_payments');
    // Already voided from Cobros: nothing left to undo there.
    if (charge.status === 'open') await voidCharge(context, charge.id);
  }
  await returnStock(context, sale.id);
  await context.transaction
    .update(storeSales)
    .set({
      status: 'void',
      voidedAt: context.now,
      voidedByUserId: context.auth.userId,
      updatedAt: context.now,
    })
    .where(eq(storeSales.id, sale.id));
  await recordAudit(context, {
    action: 'store_sale.voided',
    entityType: 'store_sale',
    entityId: sale.id,
    changes: { totalGs: sale.totalGs, paymentMethod: sale.paymentMethod },
  });
  return getStoreSale(context, sale.id);
}
