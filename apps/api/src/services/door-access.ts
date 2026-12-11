import type { CheckInInput, DoorOpenOutcome, EntranceResult } from '@guaranix/shared/schemas';
import { DoorRelayError, type DoorRelay } from '../integrations/door-relay';
import { openRelaySecret } from './access-secrets';
import { getAccessDoor, type AccessDoorRow } from './access-doors';
import { recordAccessEvent } from './access-events';
import { recordAudit } from './audit';
import { checkInWithPass } from './check-ins';
import { STAFF_ROLES, assertRole, type ServiceContext } from './context';
import { unprocessable } from './errors';
import { queueDoorOpen } from './zkteco-sync';

/** What opening a door needs from outside the database. */
export interface DoorDeps {
  relay: DoorRelay;
  authSecret: string;
}

/**
 * The one "open" every door kind shares: a relay door is pulsed now, a
 * ZKTeco door gets the command on its next poll. A relay that does not answer
 * is reported, never thrown, so the check-in that asked for it still counts.
 */
export async function releaseDoor(
  context: ServiceContext,
  deps: DoorDeps,
  door: AccessDoorRow,
): Promise<DoorOpenOutcome> {
  if (door.kind === 'zkteco') {
    await queueDoorOpen(context, door);
    return { status: 'queued' };
  }
  if (!door.relayProvider || !door.relayEndpoint || !door.relaySecretSealed) {
    return { status: 'failed', error: 'relay_not_configured' };
  }
  try {
    const secret = await openRelaySecret(
      deps.authSecret,
      door.boxId,
      door.id,
      door.relaySecretSealed,
    );
    await deps.relay.pulse(
      {
        provider: door.relayProvider,
        endpoint: door.relayEndpoint,
        deviceId: door.relayDeviceId,
        channel: door.relayChannel,
        secret,
      },
      door.openSeconds,
    );
    return { status: 'opened' };
  } catch (error) {
    if (error instanceof DoorRelayError) return { status: 'failed', error: error.code };
    // A secret that no longer opens (AUTH_SECRET rotated) or anything else unexpected.
    console.error('Door relay failed', { doorId: door.id, name: (error as Error).name });
    return { status: 'failed', error: 'relay_unreachable' };
  }
}

async function activeDoor(context: ServiceContext, doorId: string) {
  const door = await getAccessDoor(context, doorId);
  if (!door.isActive) throw unprocessable('access_door_inactive');
  return door;
}

/** Staff let someone through by hand (a guest, a staff member, a stuck card). Audited. */
export async function openDoorManually(
  context: ServiceContext,
  deps: DoorDeps,
  doorId: string,
): Promise<DoorOpenOutcome> {
  assertRole(context.auth.role, STAFF_ROLES);
  const door = await activeDoor(context, doorId);
  const outcome = await releaseDoor(context, deps, door);
  await recordAccessEvent(context, {
    doorId: door.id,
    memberId: null,
    direction: 'in',
    granted: outcome.status !== 'failed',
    source: 'manual',
    reason: outcome.status === 'failed' ? outcome.error : null,
    userId: context.auth.userId,
    occurredAt: context.now,
  });
  await recordAudit(context, {
    action: 'access_door.opened',
    entityType: 'access_door',
    entityId: door.id,
  });
  return outcome;
}

const isAdmitted = (result: EntranceResult) => result.outcome !== 'denied';

/**
 * The entrance tablet read a QR. Same rules as always (decision 0014); when
 * the tablet is set to a door, classes are looked for at that door's location,
 * the door opens on a yes, and every answer is kept as an entry or a refusal.
 */
export async function checkInAtEntrance(
  context: ServiceContext,
  deps: DoorDeps,
  input: CheckInInput,
): Promise<{ result: EntranceResult; door: DoorOpenOutcome | null }> {
  const door = input.doorId ? await activeDoor(context, input.doorId) : null;
  const result = await checkInWithPass(context, deps.authSecret, input.pass, door);
  if (!door) return { result, door: null };
  const outcome = isAdmitted(result) ? await releaseDoor(context, deps, door) : null;
  const isStaff = result.outcome === 'staff_arrived';
  await recordAccessEvent(context, {
    doorId: door.id,
    memberId: isStaff ? null : result.member.id,
    userId: isStaff ? result.member.id : null,
    direction: 'in',
    granted: isAdmitted(result),
    source: 'entrance',
    reason: result.outcome === 'denied' ? result.reason : null,
    occurredAt: context.now,
  });
  return { result, door: outcome };
}
