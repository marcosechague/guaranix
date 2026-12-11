import { t, translateAccessReason } from '@guaranix/shared';
import type { AccessEventView } from '@guaranix/shared/schemas';

/** Who passed: the member, the unassigned card, or staff opening by hand. */
export function eventPerson(event: AccessEventView): string {
  if (event.member) return `${event.member.firstName} ${event.member.lastName}`;
  if (event.cardNumber) return t('admin.access.unknownCard', { card: event.cardNumber });
  if (event.source === 'manual') return t('admin.access.manualOpen');
  if (event.source === 'entrance') return t('admin.access.staffEntry');
  return t('admin.access.unknownPerson');
}

/** "Entró", "Salió", "Pasó" or the reason it was refused. */
export function eventResult(event: AccessEventView): {
  tone: 'success' | 'warning' | 'neutral';
  label: string;
} {
  if (!event.granted) return { tone: 'warning', label: translateAccessReason(event.reason) };
  if (event.direction === 'out') return { tone: 'neutral', label: t('admin.access.out') };
  if (event.direction === 'in') return { tone: 'success', label: t('admin.access.in') };
  return { tone: 'success', label: t('admin.access.passed') };
}
