import { accessDoorCommands, accessDoors } from '@guaranix/db/schema';
import type {
  AccessDoorView,
  CreateAccessDoorInput,
  UpdateAccessDoorInput,
} from '@guaranix/shared/schemas';
import { and, asc, count, eq, inArray } from 'drizzle-orm';
import { sealRelaySecret } from './access-secrets';
import { diff, recordAudit } from './audit';
import { MANAGER_ROLES, STAFF_ROLES, assertRole, type ServiceContext } from './context';
import { conflict, isUniqueViolation, notFound, unprocessable } from './errors';
import { getLocation } from './locations';
import { definedFields } from './objects';
import { forgetDeviceState } from './zkteco-sync';

export type AccessDoorRow = typeof accessDoors.$inferSelect;

function translateUniqueViolation(error: unknown): never {
  if (!isUniqueViolation(error)) throw error;
  const text = String((error as { cause?: unknown }).cause ?? error);
  throw conflict(text.includes('device_serial') ? 'device_serial_taken' : 'access_door_name_taken');
}

async function commandCounts(context: ServiceContext, doorIds: string[]) {
  if (doorIds.length === 0) return new Map<string, { pending: number; failed: number }>();
  const rows = await context.transaction
    .select({
      doorId: accessDoorCommands.doorId,
      status: accessDoorCommands.status,
      total: count(),
    })
    .from(accessDoorCommands)
    .where(
      and(
        inArray(accessDoorCommands.doorId, doorIds),
        inArray(accessDoorCommands.status, ['pending', 'sent', 'failed']),
      ),
    )
    .groupBy(accessDoorCommands.doorId, accessDoorCommands.status);
  const counts = new Map<string, { pending: number; failed: number }>();
  for (const row of rows) {
    const current = counts.get(row.doorId) ?? { pending: 0, failed: 0 };
    if (row.status === 'failed') current.failed += row.total;
    else current.pending += row.total;
    counts.set(row.doorId, current);
  }
  return counts;
}

export function doorView(
  door: AccessDoorRow,
  commands: { pending: number; failed: number } = { pending: 0, failed: 0 },
): AccessDoorView {
  return {
    id: door.id,
    locationId: door.locationId,
    name: door.name,
    kind: door.kind,
    isActive: door.isActive,
    openSeconds: door.openSeconds,
    admitWithoutClass: door.admitWithoutClass,
    deviceSerial: door.deviceSerial,
    deviceDoorNumber: door.deviceDoorNumber,
    deviceDialect: door.deviceDialect,
    lastSeenAt: door.lastSeenAt?.toISOString() ?? null,
    lastSyncedAt: door.lastSyncedAt?.toISOString() ?? null,
    relayProvider: door.relayProvider,
    relayEndpoint: door.relayEndpoint,
    relayDeviceId: door.relayDeviceId,
    relayChannel: door.relayChannel,
    hasRelaySecret: door.relaySecretSealed !== null,
    pendingCommands: commands.pending,
    failedCommands: commands.failed,
  };
}

/** Staff see the doors (the entrance tablet picks the one it opens); only managers change them. */
export async function listAccessDoors(context: ServiceContext): Promise<AccessDoorView[]> {
  assertRole(context.auth.role, STAFF_ROLES);
  const rows = await context.transaction.select().from(accessDoors).orderBy(asc(accessDoors.name));
  const counts = await commandCounts(
    context,
    rows.map((row) => row.id),
  );
  return rows.map((row) => doorView(row, counts.get(row.id)));
}

export async function getAccessDoor(
  context: ServiceContext,
  doorId: string,
): Promise<AccessDoorRow> {
  const [door] = await context.transaction
    .select()
    .from(accessDoors)
    .where(eq(accessDoors.id, doorId));
  if (!door) throw notFound('access_door');
  return door;
}

async function assertOpenLocation(context: ServiceContext, locationId: string) {
  const location = await getLocation(context, locationId);
  if (!location.isActive) throw unprocessable('location_inactive');
}

export async function createAccessDoor(
  context: ServiceContext,
  authSecret: string,
  input: CreateAccessDoorInput,
): Promise<AccessDoorView> {
  assertRole(context.auth.role, MANAGER_ROLES);
  await assertOpenLocation(context, input.locationId);
  const id = crypto.randomUUID();
  const boxId = context.auth.boxId;
  const common = {
    id,
    boxId,
    name: input.name,
    locationId: input.locationId,
    kind: input.kind,
    openSeconds: input.openSeconds,
    admitWithoutClass: input.admitWithoutClass,
  };
  const values =
    input.kind === 'zkteco'
      ? { ...common, deviceSerial: input.deviceSerial, deviceDoorNumber: input.deviceDoorNumber }
      : {
          ...common,
          relayProvider: input.relayProvider,
          relayEndpoint: input.relayEndpoint,
          relayDeviceId: input.relayDeviceId,
          relayChannel: input.relayChannel,
          relaySecretSealed: await sealRelaySecret(authSecret, boxId, id, input.relaySecret),
        };
  const [door] = await context.transaction
    .insert(accessDoors)
    .values(values)
    .returning()
    .catch(translateUniqueViolation);
  if (!door) throw new Error('Access door insert returned no row');
  await recordAudit(context, {
    action: 'access_door.created',
    entityType: 'access_door',
    entityId: door.id,
    changes: { kind: door.kind, name: door.name, locationId: door.locationId },
  });
  return doorView(door);
}

const ZKTECO_ONLY = ['deviceSerial', 'deviceDoorNumber'] as const;
const RELAY_ONLY = [
  'relayProvider',
  'relayEndpoint',
  'relayDeviceId',
  'relayChannel',
  'relaySecret',
] as const;

/** A field of the other kind is a mistake, not something to ignore silently. */
function assertFieldsFitKind(door: AccessDoorRow, input: UpdateAccessDoorInput) {
  const foreign = door.kind === 'zkteco' ? RELAY_ONLY : ZKTECO_ONLY;
  if (foreign.some((field) => input[field] !== undefined)) {
    throw unprocessable('access_door_kind_mismatch');
  }
}

export async function updateAccessDoor(
  context: ServiceContext,
  authSecret: string,
  doorId: string,
  input: UpdateAccessDoorInput,
): Promise<AccessDoorView> {
  assertRole(context.auth.role, MANAGER_ROLES);
  const before = await getAccessDoor(context, doorId);
  assertFieldsFitKind(before, input);
  const { relaySecret, ...rest } = definedFields(input);
  if (rest.locationId && rest.locationId !== before.locationId) {
    await assertOpenLocation(context, rest.locationId);
  }
  const nextProvider = rest.relayProvider ?? before.relayProvider;
  const nextDeviceId = rest.relayDeviceId === undefined ? before.relayDeviceId : rest.relayDeviceId;
  if (before.kind === 'relay' && nextProvider === 'shelly_cloud' && !nextDeviceId) {
    throw unprocessable('relay_device_id_required');
  }
  const sealed = relaySecret
    ? { relaySecretSealed: await sealRelaySecret(authSecret, before.boxId, doorId, relaySecret) }
    : {};
  if (Object.keys(rest).length === 0 && !relaySecret) return doorView(before);
  // A new serial is another device: it starts from nothing and gets the whole list again.
  const serialChanged =
    rest.deviceSerial !== undefined && rest.deviceSerial !== before.deviceSerial;
  const doorChanged =
    rest.deviceDoorNumber !== undefined && rest.deviceDoorNumber !== before.deviceDoorNumber;
  if (serialChanged || doorChanged) await forgetDeviceState(context, doorId);
  const newDevice = serialChanged
    ? { deviceDialect: null, deviceLogStamp: null, lastSeenAt: null }
    : {};
  // Location or on/off changes who may pass: compare the list on the next poll.
  const resync = before.kind === 'zkteco' ? { lastSyncedAt: null } : {};
  const [door] = await context.transaction
    .update(accessDoors)
    .set({ ...rest, ...sealed, ...newDevice, ...resync })
    .where(eq(accessDoors.id, doorId))
    .returning()
    .catch(translateUniqueViolation);
  if (!door) throw notFound('access_door');
  await recordAudit(context, {
    action: 'access_door.updated',
    entityType: 'access_door',
    entityId: door.id,
    changes: { ...diff(before, rest), ...(relaySecret ? { relaySecret: 'replaced' } : {}) },
  });
  return doorView(door);
}

/** Staff fixed something on the device: forget what it was told and send everything again. */
export async function resyncAccessDoor(context: ServiceContext, doorId: string): Promise<void> {
  assertRole(context.auth.role, MANAGER_ROLES);
  const door = await getAccessDoor(context, doorId);
  if (door.kind !== 'zkteco') throw unprocessable('access_door_kind_mismatch');
  await forgetDeviceState(context, door.id);
  await recordAudit(context, {
    action: 'access_door.resynced',
    entityType: 'access_door',
    entityId: door.id,
  });
}
