import { accessDoorCommands, accessDoorMembers, accessDoors } from '@guaranix/db/schema';
import { and, asc, desc, eq, inArray, lt, or } from 'drizzle-orm';
import { allowedMembersAt } from './access-allow-list';
import type { AccessDoorRow } from './access-doors';
import { boxToday } from './box-calendar';
import type { ServiceContext } from './context';
import {
  deleteUserCommands,
  deviceName,
  openDoorCommand,
  upsertUserCommands,
  wrapCommand,
} from './zkteco-protocol';

/** How often a polling device gets its member list compared again. */
export const SYNC_EVERY_MS = 5 * 60 * 1000;
/** A command sent and never answered is sent again after this. */
const RESEND_AFTER_MS = 2 * 60 * 1000;
/** Commands per poll. Firmware that only runs the first gets the rest on later polls. */
const COMMANDS_PER_POLL = 8;

type DoorMemberRow = typeof accessDoorMembers.$inferSelect;

async function enqueue(
  context: ServiceContext,
  door: AccessDoorRow,
  bodies: string[],
  options: { memberId?: string; isUrgent?: boolean } = {},
) {
  if (bodies.length === 0) return;
  await context.transaction.insert(accessDoorCommands).values(
    bodies.map((body) => ({
      boxId: door.boxId,
      doorId: door.id,
      body,
      memberId: options.memberId ?? null,
      isUrgent: options.isUrgent ?? false,
    })),
  );
}

/** "Open" for a ZKTeco door: first in line, picked up on the next poll. */
export function queueDoorOpen(context: ServiceContext, door: AccessDoorRow) {
  return enqueue(context, door, [openDoorCommand(door.deviceDoorNumber, door.openSeconds)], {
    isUrgent: true,
  });
}

const sameState = (
  current: DoorMemberRow,
  wanted: { pin: number; cardNumber: string | null; validUntil: string },
) =>
  current.pin === wanted.pin &&
  current.cardNumber === wanted.cardNumber &&
  current.validUntil === wanted.validUntil;

/**
 * Compares who should pass this door today with what the device was told,
 * and queues only the difference: new or changed members are written, members
 * who stopped qualifying (fee overdue, plan ended, card removed) are deleted.
 * Needs the device's dialect, so it waits for the first handshake.
 */
export async function syncDoorMembers(
  context: ServiceContext,
  door: AccessDoorRow,
): Promise<{ written: number; removed: number }> {
  const dialect = door.deviceDialect;
  if (door.kind !== 'zkteco' || !dialect) return { written: 0, removed: 0 };
  const today = await boxToday(context);
  const wanted = door.isActive
    ? await allowedMembersAt(context, door.locationId, today)
    : new Map<string, never>();
  const current = await context.transaction
    .select()
    .from(accessDoorMembers)
    .where(eq(accessDoorMembers.doorId, door.id));
  const currentByMember = new Map(current.map((row) => [row.memberId, row]));

  let written = 0;
  for (const member of wanted.values()) {
    const before = currentByMember.get(member.memberId);
    if (before && sameState(before, member)) continue;
    // A new PIN for the same member: the old user must go first.
    if (before && before.pin !== member.pin) {
      await enqueue(context, door, deleteUserCommands(dialect, before.pin));
    }
    const user = {
      pin: member.pin,
      cardNumber: member.cardNumber,
      validUntil: member.validUntil,
      name: deviceName(member.firstName, member.lastName),
    };
    await enqueue(context, door, upsertUserCommands(dialect, user, door.deviceDoorNumber), {
      memberId: member.memberId,
    });
    const state = { pin: member.pin, cardNumber: member.cardNumber, validUntil: member.validUntil };
    await context.transaction
      .insert(accessDoorMembers)
      .values({ boxId: door.boxId, doorId: door.id, memberId: member.memberId, ...state })
      .onConflictDoUpdate({
        target: [accessDoorMembers.doorId, accessDoorMembers.memberId],
        set: state,
      });
    written += 1;
  }

  const leaving = current.filter((row) => !wanted.has(row.memberId));
  for (const row of leaving) {
    await enqueue(context, door, deleteUserCommands(dialect, row.pin), { memberId: row.memberId });
  }
  if (leaving.length > 0) {
    await context.transaction.delete(accessDoorMembers).where(
      inArray(
        accessDoorMembers.id,
        leaving.map((row) => row.id),
      ),
    );
  }
  await context.transaction
    .update(accessDoors)
    .set({ lastSyncedAt: context.now })
    .where(eq(accessDoors.id, door.id));
  return { written, removed: leaving.length };
}

/**
 * Forgets what the device was told and drops its queue, so the next poll
 * sends the whole list again: a new device behind the same door, or staff
 * asking for a full resync after fixing something on the device.
 */
export async function forgetDeviceState(context: ServiceContext, doorId: string) {
  await context.transaction.delete(accessDoorMembers).where(eq(accessDoorMembers.doorId, doorId));
  await context.transaction
    .delete(accessDoorCommands)
    .where(
      and(
        eq(accessDoorCommands.doorId, doorId),
        inArray(accessDoorCommands.status, ['pending', 'sent', 'failed']),
      ),
    );
  await context.transaction
    .update(accessDoors)
    .set({ lastSyncedAt: null })
    .where(eq(accessDoors.id, doorId));
}

/** Makes every ZKTeco door compare its list on its next poll (a member's card changed). */
export async function requestResyncOfAllDoors(context: ServiceContext) {
  await context.transaction
    .update(accessDoors)
    .set({ lastSyncedAt: null })
    .where(eq(accessDoors.kind, 'zkteco'));
}

/** The next commands for a polling device, urgent first, marked as sent. */
export async function takeCommands(context: ServiceContext, doorId: string): Promise<string[]> {
  const resendBefore = new Date(context.now.getTime() - RESEND_AFTER_MS);
  const rows = await context.transaction
    .select()
    .from(accessDoorCommands)
    .where(
      and(
        eq(accessDoorCommands.doorId, doorId),
        or(
          eq(accessDoorCommands.status, 'pending'),
          and(eq(accessDoorCommands.status, 'sent'), lt(accessDoorCommands.sentAt, resendBefore)),
        ),
      ),
    )
    .orderBy(desc(accessDoorCommands.isUrgent), asc(accessDoorCommands.number))
    .limit(COMMANDS_PER_POLL)
    .for('update', { skipLocked: true });
  if (rows.length === 0) return [];
  await context.transaction
    .update(accessDoorCommands)
    .set({ status: 'sent', sentAt: context.now })
    .where(
      inArray(
        accessDoorCommands.id,
        rows.map((row) => row.id),
      ),
    );
  return rows.map((row) => wrapCommand(row.number, row.body));
}

/**
 * The device's answer to each command. A negative code is a refusal: it stays
 * visible on the door (not retried in a loop) until staff fix the cause and ask
 * for a full resync.
 */
export async function recordCommandResults(
  context: ServiceContext,
  doorId: string,
  results: { number: number; code: number }[],
) {
  for (const result of results) {
    await context.transaction
      .update(accessDoorCommands)
      .set({
        status: result.code < 0 ? 'failed' : 'done',
        resultCode: result.code,
        finishedAt: context.now,
      })
      .where(
        and(
          eq(accessDoorCommands.doorId, doorId),
          eq(accessDoorCommands.number, result.number),
          inArray(accessDoorCommands.status, ['pending', 'sent']),
        ),
      );
  }
}
