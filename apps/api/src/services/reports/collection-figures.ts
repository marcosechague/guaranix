import type { CollectionMonth, CollectionReport } from '@guaranix/shared';
import type { PaymentMethod } from '@guaranix/shared/domain';
import { localSlot, roundRate } from './local-time';

export interface ConfirmedPayment {
  paidAt: Date;
  amountGs: number;
  method: PaymentMethod;
}

export interface BilledFee {
  dueOn: string;
  amountGs: number;
  paidGs: number;
}

/** `2026-11` → the `count` months ending there, oldest first. */
export function monthsEndingAt(lastMonth: string, count: number): string[] {
  const [year, month] = lastMonth.split('-').map(Number) as [number, number];
  return Array.from({ length: count }, (_, index) => {
    const offset = month - 1 - (count - 1 - index);
    const date = new Date(Date.UTC(year, offset, 1));
    return date.toISOString().slice(0, 7);
  });
}

/**
 * Money per month: what came in (any confirmed payment) and, for the fees due
 * that month, how much is paid and how much is still owed. Fees past `today`
 * that are still owed add up to `overdueGs`.
 */
export function summarizeCollections(input: {
  months: readonly string[];
  payments: readonly ConfirmedPayment[];
  fees: readonly BilledFee[];
  timeZone: string;
  today: string;
}): CollectionReport {
  const months = new Map<string, CollectionMonth>(
    input.months.map((month) => [
      month,
      { month, collectedGs: 0, billedGs: 0, billedPaidGs: 0, billedOwedGs: 0 },
    ]),
  );
  const methods = new Map<PaymentMethod, { amountGs: number; payments: number }>();
  let collectedGs = 0;
  for (const payment of input.payments) {
    const row = months.get(localSlot(input.timeZone, payment.paidAt).date.slice(0, 7));
    if (!row) continue;
    row.collectedGs += payment.amountGs;
    collectedGs += payment.amountGs;
    const method = methods.get(payment.method) ?? { amountGs: 0, payments: 0 };
    method.amountGs += payment.amountGs;
    method.payments += 1;
    methods.set(payment.method, method);
  }
  let billedGs = 0;
  let billedPaidGs = 0;
  let overdueGs = 0;
  for (const fee of input.fees) {
    const row = months.get(fee.dueOn.slice(0, 7));
    if (!row) continue;
    const paid = Math.min(fee.paidGs, fee.amountGs);
    const owed = fee.amountGs - paid;
    row.billedGs += fee.amountGs;
    row.billedPaidGs += paid;
    row.billedOwedGs += owed;
    billedGs += fee.amountGs;
    billedPaidGs += paid;
    if (fee.dueOn < input.today) overdueGs += owed;
  }
  return {
    months: [...months.values()],
    byMethod: [...methods.entries()]
      .map(([method, totals]) => ({ method, ...totals }))
      .sort((first, second) => second.amountGs - first.amountGs),
    collectedGs,
    collectionRate: billedGs === 0 ? null : roundRate(billedPaidGs / billedGs),
    overdueGs,
  };
}
