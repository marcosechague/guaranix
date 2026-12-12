import { and, eq, ne } from 'drizzle-orm';
import { boxUsers, charges, memberPlans, members, payments } from '../schema';
import type { ScopedTransaction } from '../scope';
import { localDate } from './calendar';

const METHODS = ['cash', 'bank_transfer', 'bank_transfer', 'qr', 'cash'] as const;

/** `2026-12-11`, 3 → `2026-09` */
function monthsBack(today: string, count: number): string {
  const [year, month] = today.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, month - 1 - count, 1)).toISOString().slice(0, 7);
}

/**
 * A monthly fee per active member for each past month since they joined, at
 * their plan's price. Almost all are paid (older months more so); a handful
 * stay open, like in any real center.
 */
export async function seedPaymentHistory(
  transaction: ScopedTransaction,
  options: { boxId: string; months: number; random: () => number },
) {
  const { boxId, random } = options;
  const today = localDate();
  const [staff] = await transaction
    .select({ userId: boxUsers.userId })
    .from(boxUsers)
    .where(eq(boxUsers.role, 'box_owner'))
    .limit(1);
  const plans = await transaction
    .select({ memberId: memberPlans.memberId, priceGs: memberPlans.priceGs, id: memberPlans.id })
    .from(memberPlans)
    .innerJoin(members, eq(members.id, memberPlans.memberId))
    .where(and(ne(memberPlans.status, 'cancelled'), eq(members.status, 'active')));
  const joined = new Map(
    (await transaction.select({ id: members.id, joinedOn: members.joinedOn }).from(members)).map(
      (row) => [row.id, row.joinedOn],
    ),
  );
  // Fees already there (the current billing seed) are not doubled.
  const seen = new Set(
    (
      await transaction.select({ memberId: charges.memberId, dueOn: charges.dueOn }).from(charges)
    ).map((row) => `${row.memberId}|${row.dueOn.slice(0, 7)}`),
  );
  const feeRows: (typeof charges.$inferInsert)[] = [];
  for (let back = options.months; back >= 1; back -= 1) {
    const month = monthsBack(today, back);
    for (const [index, plan] of plans.entries()) {
      const key = `${plan.memberId}|${month}`;
      const dueOn = `${month}-${String(1 + ((index * 3) % 27)).padStart(2, '0')}`;
      // Members with no history (joined today) are billed as if they had been around.
      const since = joined.get(plan.memberId) ?? today;
      if (seen.has(key) || (since > dueOn && since < today)) continue;
      seen.add(key);
      // Older months are settled; the last one still has a few people behind.
      const unpaid = random() < (back === 1 ? 0.12 : 0.03);
      feeRows.push({
        boxId,
        memberId: plan.memberId,
        memberPlanId: plan.id,
        description: 'Cuota mensual',
        amountGs: plan.priceGs,
        dueOn,
        status: unpaid ? 'open' : 'paid',
      });
    }
  }
  if (feeRows.length === 0) return;
  const fees = await transaction.insert(charges).values(feeRows).returning();
  const paymentRows = fees
    .filter((fee) => fee.status === 'paid')
    .map((fee): typeof payments.$inferInsert => {
      const method = METHODS[Math.floor(random() * METHODS.length)] ?? 'cash';
      const paidAt = new Date(
        `${fee.dueOn}T${String(11 + Math.floor(random() * 10)).padStart(2, '0')}:00:00.000Z`,
      );
      paidAt.setUTCDate(paidAt.getUTCDate() + Math.floor(random() * 6));
      return {
        boxId,
        memberId: fee.memberId,
        chargeId: fee.id,
        amountGs: fee.amountGs,
        // QR needs a receipt; the demo's sample receipt key stands in for it.
        method,
        status: 'confirmed',
        paidAt,
        reference:
          method === 'cash' ? null : `OP-${String(200_000 + Math.floor(random() * 700_000))}`,
        receiptFileKey: method === 'qr' ? `boxes/${boxId}/receipts/seed/history.png` : null,
        recordedByUserId: staff?.userId ?? null,
        reviewedByUserId: staff?.userId ?? null,
        reviewedAt: paidAt,
      };
    });
  for (let index = 0; index < paymentRows.length; index += 500) {
    await transaction.insert(payments).values(paymentRows.slice(index, index + 500));
  }
}
