import { and, eq, gte, lt, lte, ne } from 'drizzle-orm';
import { charges, payments } from '@guaranix/db/schema';
import { addDays, zonedInstant } from '@guaranix/shared';
import type { CollectionReport } from '@guaranix/shared';
import { boxToday, currentBox } from '../box-calendar';
import { confirmedPaidByCharge } from '../charges';
import { MANAGER_ROLES, assertRole, type ServiceContext } from '../context';
import { monthsEndingAt, summarizeCollections } from './collection-figures';

function lastDayOf(month: string): string {
  const [year, monthNumber] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(year, monthNumber, 0)).toISOString().slice(0, 10);
}

/** Collected and owed, month by month, for the last `months` months including this one. */
export async function collectionReport(
  context: ServiceContext,
  query: { months: number },
): Promise<CollectionReport> {
  assertRole(context.auth.role, MANAGER_ROLES);
  const box = await currentBox(context);
  const today = await boxToday(context);
  const months = monthsEndingAt(today.slice(0, 7), query.months);
  const firstDay = `${months[0] ?? today.slice(0, 7)}-01`;
  const lastDay = lastDayOf(months.at(-1) ?? today.slice(0, 7));
  const confirmed = await context.transaction
    .select({ paidAt: payments.paidAt, amountGs: payments.amountGs, method: payments.method })
    .from(payments)
    .where(
      and(
        eq(payments.status, 'confirmed'),
        gte(payments.paidAt, zonedInstant(firstDay, '00:00', box.timezone)),
        lt(payments.paidAt, zonedInstant(addDays(lastDay, 1), '00:00', box.timezone)),
      ),
    );
  const due = await context.transaction
    .select({ id: charges.id, dueOn: charges.dueOn, amountGs: charges.amountGs })
    .from(charges)
    .where(
      and(ne(charges.status, 'void'), gte(charges.dueOn, firstDay), lte(charges.dueOn, lastDay)),
    );
  const paid = await confirmedPaidByCharge(
    context,
    due.map((fee) => fee.id),
  );
  return summarizeCollections({
    months,
    payments: confirmed,
    fees: due.map((fee) => ({ ...fee, paidGs: paid.get(fee.id) ?? 0 })),
    timeZone: box.timezone,
    today,
  });
}
