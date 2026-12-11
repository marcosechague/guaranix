import { type SchemaDatabase, withBoxScope, withSystemScope } from '@guaranix/db';
import { accessCredentials, accessDoors, boxes } from '@guaranix/db/schema';
import { deviceSerialSchema, zonedInstant } from '@guaranix/shared';
import { and, eq } from 'drizzle-orm';
import type { AccessDoorRow } from './access-doors';
import { recordAccessEvent } from './access-events';
import { markBookedAttendance } from './check-ins';
import type { ServiceContext } from './context';
import {
  type DeviceEndpoint,
  type DevicePass,
  dialectFromHandshake,
  handshakeBody,
  parseAttendanceLog,
  parseCommandResults,
  parseRealtimeLog,
  sessionBody,
  sessionIdFor,
  utcOffsetHours,
} from './zkteco-protocol';
import { SYNC_EVERY_MS, recordCommandResults, syncDoorMembers, takeCommands } from './zkteco-sync';

export interface DeviceRequest {
  method: string;
  endpoint: DeviceEndpoint;
  query: URLSearchParams;
  body: string;
}

export interface DeviceResponse {
  status: 200 | 400 | 401;
  body: string;
}

/**
 * Devices act without a person: attendance is marked as front desk would, and
 * nothing a device does writes to the audit log. The zero id is no user.
 */
const DEVICE_ACTOR = '00000000-0000-0000-0000-000000000000';
/** Older passes are history being uploaded after an outage, not someone at the door now. */
const ATTENDANCE_WINDOW_MS = 15 * 60 * 1000;
/** `lastSeenAt` is written at most this often: devices poll every few seconds. */
const SEEN_EVERY_MS = 60 * 1000;

const OK = (body = 'OK'): DeviceResponse => ({ status: 200, body });

/** The door behind a serial, whatever box it belongs to: the serial is all the device sends. */
async function doorForSerial(database: SchemaDatabase, serial: string) {
  const [row] = await withSystemScope(database, (transaction) =>
    transaction
      .select({ door: accessDoors, timezone: boxes.timezone })
      .from(accessDoors)
      .innerJoin(boxes, eq(boxes.id, accessDoors.boxId))
      .where(and(eq(accessDoors.deviceSerial, serial), eq(accessDoors.kind, 'zkteco'))),
  );
  return row ?? null;
}

/** "11:42:05 in Asunción" from a device line, as an instant. */
function instantOf(localTime: string, timezone: string): Date {
  const [date = '', time = ''] = localTime.split(' ');
  const seconds = Number(time.slice(6, 8)) || 0;
  return new Date(zonedInstant(date, time.slice(0, 5), timezone).getTime() + seconds * 1000);
}

async function storePasses(
  context: ServiceContext,
  door: AccessDoorRow,
  timezone: string,
  passes: DevicePass[],
) {
  const credentials = await context.transaction
    .select({ pin: accessCredentials.pin, memberId: accessCredentials.memberId })
    .from(accessCredentials);
  const memberByPin = new Map(credentials.map((row) => [row.pin, row.memberId]));
  for (const pass of passes) {
    const memberId = pass.pin ? (memberByPin.get(pass.pin) ?? null) : null;
    const occurredAt = instantOf(pass.localTime, timezone);
    const isNew = await recordAccessEvent(context, {
      doorId: door.id,
      memberId,
      direction: pass.direction,
      granted: pass.granted,
      source: 'device',
      reason: pass.reason,
      // Only a card nobody has is worth showing: staff can hand it out.
      cardNumber: memberId ? null : pass.cardNumber,
      deviceEventKey: pass.key,
      occurredAt,
    });
    const recent = Math.abs(context.now.getTime() - occurredAt.getTime()) < ATTENDANCE_WINDOW_MS;
    if (isNew && recent && memberId && pass.granted && pass.direction !== 'out') {
      await markBookedAttendance(context, memberId, door.locationId);
    }
  }
}

async function handshake(
  context: ServiceContext,
  door: AccessDoorRow,
  request: DeviceRequest,
  secret: string,
  timezone: string,
) {
  const dialect = dialectFromHandshake(request.query);
  if (dialect !== door.deviceDialect) {
    await context.transaction
      .update(accessDoors)
      .set({ deviceDialect: dialect, lastSyncedAt: null })
      .where(eq(accessDoors.id, door.id));
  }
  return OK(
    handshakeBody({
      serial: door.deviceSerial ?? '',
      dialect,
      logStamp: door.deviceLogStamp,
      offsetHours: utcOffsetHours(timezone, context.now),
      sessionId: await sessionIdFor(secret, door.deviceSerial ?? ''),
    }),
  );
}

async function upload(
  context: ServiceContext,
  door: AccessDoorRow,
  request: DeviceRequest,
  timezone: string,
) {
  const table = (request.query.get('table') ?? request.query.get('tablename') ?? '').toLowerCase();
  if (table === 'rtlog') {
    const passes = parseRealtimeLog(request.body);
    await storePasses(context, door, timezone, passes);
    return OK();
  }
  if (table === 'attlog') {
    const passes = parseAttendanceLog(request.body);
    await storePasses(context, door, timezone, passes);
    const stamp = request.query.get('Stamp');
    if (stamp && /^\d{1,20}$/.test(stamp)) {
      await context.transaction
        .update(accessDoors)
        .set({ deviceLogStamp: stamp })
        .where(eq(accessDoors.id, door.id));
    }
    return OK(`OK: ${passes.length}`);
  }
  // Door states, operation logs, photos, templates: acknowledged and dropped.
  return OK();
}

/** A poll: compare the member list now and then if it is due, and hand out commands. */
async function poll(context: ServiceContext, door: AccessDoorRow) {
  const due =
    !door.lastSyncedAt || context.now.getTime() - door.lastSyncedAt.getTime() >= SYNC_EVERY_MS;
  if (due) await syncDoorMembers(context, door);
  const commands = await takeCommands(context, door.id);
  return OK(commands.length > 0 ? commands.join('\n') : 'OK');
}

async function handleKnownDevice(
  context: ServiceContext,
  door: AccessDoorRow,
  timezone: string,
  request: DeviceRequest,
  secret: string,
): Promise<DeviceResponse> {
  const stale =
    !door.lastSeenAt || context.now.getTime() - door.lastSeenAt.getTime() > SEEN_EVERY_MS;
  if (stale) {
    await context.transaction
      .update(accessDoors)
      .set({ lastSeenAt: context.now })
      .where(eq(accessDoors.id, door.id));
  }
  switch (request.endpoint) {
    case 'cdata':
      return request.method === 'GET'
        ? handshake(context, door, request, secret, timezone)
        : upload(context, door, request, timezone);
    case 'registry':
      return OK(`RegistryCode=${await sessionIdFor(secret, door.deviceSerial ?? '')}`);
    case 'push':
      return OK(sessionBody(await sessionIdFor(secret, door.deviceSerial ?? ''), false));
    case 'getrequest':
      return poll(context, door);
    case 'devicecmd':
      await recordCommandResults(context, door.id, parseCommandResults(request.body));
      return OK();
    default:
      return OK();
  }
}

/**
 * Everything a ZKTeco controller sends to `/iclock/*`. The serial is the only
 * identity a device has, so an unknown or deactivated serial gets nothing and
 * reaches no box; a known one only ever touches its own box and door.
 */
export async function handleDeviceRequest(
  database: SchemaDatabase,
  secret: string,
  request: DeviceRequest,
  now: Date,
): Promise<DeviceResponse> {
  // Pings come every few seconds and carry nothing: no database work at all.
  if (request.endpoint === 'ping') return OK();
  const serial = deviceSerialSchema.safeParse(request.query.get('SN') ?? '');
  if (!serial.success) return { status: 400, body: 'ERROR' };
  const found = await doorForSerial(database, serial.data);
  // A switched-off door still connects: that is how it learns to let nobody in.
  if (!found) return { status: 401, body: 'UNKNOWN DEVICE' };
  const { door, timezone } = found;
  const auth = { boxId: door.boxId, userId: DEVICE_ACTOR, role: 'reception' as const };
  return withBoxScope(database, { boxId: door.boxId }, (transaction) =>
    handleKnownDevice({ transaction, auth, now }, door, timezone, request, secret),
  );
}
