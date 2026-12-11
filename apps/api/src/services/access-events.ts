import { accessCredentials, accessDoors, accessEvents, members } from '@guaranix/db/schema';
import { zonedInstant } from '@guaranix/shared';
import type {
  AccessActivityView,
  AccessEventsQuery,
  AccessEventView,
  UnknownCardView,
} from '@guaranix/shared/schemas';
import type { AccessDirection, AccessEventSource } from '@guaranix/shared/domain';
import { addDays } from '@guaranix/shared';
import { and, desc, eq, gte, isNotNull, lt } from 'drizzle-orm';
import { currentBox } from './box-calendar';
import { FRONT_DESK_ROLES, STAFF_ROLES, assertRole, type ServiceContext } from './context';

export interface NewAccessEvent {
  doorId: string;
  memberId: string | null;
  direction: AccessDirection;
  granted: boolean;
  source: AccessEventSource;
  reason?: string | null;
  cardNumber?: string | null;
  deviceEventKey?: string | null;
  userId?: string | null;
  occurredAt: Date;
}

/** Stores a pass. A device line seen before (same key) is ignored: uploads get resent. */
export async function recordAccessEvent(
  context: ServiceContext,
  event: NewAccessEvent,
): Promise<boolean> {
  const inserted = await context.transaction
    .insert(accessEvents)
    .values({ ...event, boxId: context.auth.boxId })
    .onConflictDoNothing({ target: [accessEvents.doorId, accessEvents.deviceEventKey] })
    .returning({ id: accessEvents.id });
  return inserted.length > 0;
}

function eventView(row: {
  event: typeof accessEvents.$inferSelect;
  doorName: string;
  locationId: string;
  member: { id: string; firstName: string; lastName: string } | null;
}): AccessEventView {
  return {
    id: row.event.id,
    doorId: row.event.doorId,
    doorName: row.doorName,
    locationId: row.locationId,
    member: row.member?.id ? row.member : null,
    direction: row.event.direction,
    granted: row.event.granted,
    source: row.event.source,
    reason: row.event.reason,
    cardNumber: row.event.cardNumber,
    occurredAt: row.event.occurredAt.toISOString(),
  };
}

/**
 * One box day at the doors, newest first, with who is inside now: members
 * whose last let-through pass today was an entry. Passes with no direction
 * (a single reader) count as entries.
 */
export async function listAccessActivity(
  context: ServiceContext,
  query: AccessEventsQuery,
): Promise<AccessActivityView> {
  assertRole(context.auth.role, FRONT_DESK_ROLES);
  const { timezone } = await currentBox(context);
  const from = zonedInstant(query.date, '00:00', timezone);
  const to = zonedInstant(addDays(query.date, 1), '00:00', timezone);
  const rows = await context.transaction
    .select({
      event: accessEvents,
      doorName: accessDoors.name,
      locationId: accessDoors.locationId,
      member: { id: members.id, firstName: members.firstName, lastName: members.lastName },
    })
    .from(accessEvents)
    .innerJoin(accessDoors, eq(accessDoors.id, accessEvents.doorId))
    .leftJoin(members, eq(members.id, accessEvents.memberId))
    .where(
      and(
        gte(accessEvents.occurredAt, from),
        lt(accessEvents.occurredAt, to),
        query.locationId ? eq(accessDoors.locationId, query.locationId) : undefined,
      ),
    )
    .orderBy(desc(accessEvents.occurredAt))
    .limit(500);
  const events = rows.map(eventView);
  const lastPass = new Map<string, AccessDirection>();
  for (const event of events) {
    if (!event.granted || !event.member || lastPass.has(event.member.id)) continue;
    lastPass.set(event.member.id, event.direction);
  }
  const granted = events.filter((event) => event.granted);
  return {
    events,
    insideNow: [...lastPass.values()].filter((direction) => direction !== 'out').length,
    entries: granted.filter((event) => event.direction !== 'out').length,
    exits: granted.filter((event) => event.direction === 'out').length,
    refused: events.length - granted.length,
  };
}

/**
 * Cards tapped in the last day that nobody has yet, newest first, so the
 * front desk can hand out a card by tapping it and picking it from this list.
 */
export async function listUnknownCards(context: ServiceContext): Promise<UnknownCardView[]> {
  assertRole(context.auth.role, STAFF_ROLES);
  const since = new Date(context.now.getTime() - 24 * 3_600_000);
  const rows = await context.transaction
    .select({
      cardNumber: accessEvents.cardNumber,
      doorName: accessDoors.name,
      occurredAt: accessEvents.occurredAt,
      assignedTo: accessCredentials.memberId,
    })
    .from(accessEvents)
    .innerJoin(accessDoors, eq(accessDoors.id, accessEvents.doorId))
    .leftJoin(accessCredentials, eq(accessCredentials.cardNumber, accessEvents.cardNumber))
    .where(and(isNotNull(accessEvents.cardNumber), gte(accessEvents.occurredAt, since)))
    .orderBy(desc(accessEvents.occurredAt))
    .limit(50);
  const seen = new Set<string>();
  const cards: UnknownCardView[] = [];
  for (const row of rows) {
    if (!row.cardNumber || row.assignedTo || seen.has(row.cardNumber)) continue;
    seen.add(row.cardNumber);
    cards.push({
      cardNumber: row.cardNumber,
      doorName: row.doorName,
      occurredAt: row.occurredAt.toISOString(),
    });
  }
  return cards.slice(0, 5);
}
