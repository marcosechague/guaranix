import type { AccessDirection, ZktecoDialect } from '@guaranix/shared/domain';

/**
 * ZKTeco "PUSH" / ADMS wire format, as plain string handling so it is tested
 * without a device. The controller is the HTTP client: it dials in to
 * `/iclock/...`, uploads what happened and polls for commands, so nothing has
 * to be opened in the box's router. Two dialects exist: access-control firmware
 * (`acc`: tables `user`, `userauthorize`, `rtlog`) and time-attendance firmware
 * (`att`: `USERINFO`, `ATTLOG`). Field names follow ZKTeco's push documents and
 * what installers have reported from real devices; see decision 0019.
 */

/** Paths are fixed in firmware; some add `.aspx`. */
export const DEVICE_ENDPOINTS = [
  'cdata',
  'getrequest',
  'devicecmd',
  'registry',
  'push',
  'ping',
  'querydata',
  'rtdata',
] as const;
export type DeviceEndpoint = (typeof DEVICE_ENDPOINTS)[number];

/** `/iclock/cdata.aspx` → `cdata`. Anything else is not a device path. */
export function deviceEndpointOf(path: string): DeviceEndpoint | null {
  const match = /^\/iclock\/([a-z]+)(?:\.aspx)?$/.exec(path);
  const name = match?.[1];
  return (DEVICE_ENDPOINTS as readonly string[]).includes(name ?? '')
    ? (name as DeviceEndpoint)
    : null;
}

/** Seconds between command polls: the delay a member sees between "open" and the turn. */
export const POLL_SECONDS = 3;

/** Whole hours east of UTC where the box is (Paraguay: -3), as the device wants it. */
export function utcOffsetHours(timeZone: string, now: Date): number {
  const wallClock = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  })
    .format(now)
    .replace(', ', 'T');
  return Math.round((Date.parse(`${wallClock}:00Z`) - now.getTime()) / 3_600_000);
}

/** Access-control firmware announces itself with `DeviceType=acc` or a 3.x push version. */
export function dialectFromHandshake(query: URLSearchParams): ZktecoDialect {
  const type = query.get('DeviceType') ?? query.get('devicetype');
  if (type) return type.toLowerCase() === 'acc' ? 'acc' : 'att';
  const version = query.get('pushver') ?? '';
  return /^3\./.test(version) ? 'acc' : 'att';
}

/**
 * Answer to `GET cdata?options=all`. Time-attendance firmware reads the
 * `GET OPTION` block; access-control firmware reads the session block. Only
 * door events are asked for: never the user table, which carries card numbers.
 */
export function handshakeBody(options: {
  serial: string;
  dialect: ZktecoDialect;
  logStamp: string | null;
  offsetHours: number;
  sessionId: string;
}): string {
  if (options.dialect === 'acc') return sessionBody(options.sessionId, true);
  return [
    `GET OPTION FROM: ${options.serial}`,
    `ATTLOGStamp=${options.logStamp ?? '0'}`,
    'OPERLOGStamp=9999',
    'ATTPHOTOStamp=None',
    'ErrorDelay=30',
    `Delay=${POLL_SECONDS}`,
    'TransTimes=00:00;14:05',
    'TransInterval=1',
    'TransFlag=TransData AttLog',
    `TimeZone=${options.offsetHours}`,
    'Realtime=1',
    'Encrypt=None',
  ].join('\r\n');
}

/** Access-control session options, for `cdata?options=all` and `GET push`. */
export function sessionBody(sessionId: string, registered: boolean): string {
  return [
    ...(registered ? ['registry=ok', `RegistryCode=${sessionId}`] : []),
    'ServerVersion=3.1.2',
    'ServerName=GuaraniX',
    'PushProtVer=3.1.2',
    'ErrorDelay=30',
    `RequestDelay=${POLL_SECONDS}`,
    'TransTimes=00:00\t14:00',
    'TransInterval=1',
    'TransTables=Transaction',
    'Realtime=1',
    `SessionID=${sessionId}`,
    'TimeoutSec=10',
  ].join('\r\n');
}

/** One queued command as the device expects it: `C:<number>:<body>`. */
export function wrapCommand(number: number, body: string): string {
  return `C:${number}:${body}`;
}

/** What goes on the device: no tabs or line breaks (they split fields), ASCII, short. */
export function deviceName(firstName: string, lastName: string): string {
  const initial = lastName.trim().charAt(0);
  return `${firstName.trim()}${initial ? ` ${initial}.` : ''}`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^A-Za-z0-9 .'-]/g, '')
    .slice(0, 24);
}

const compactDate = (date: string) => date.replaceAll('-', '');

export interface DeviceUser {
  pin: number;
  name: string;
  cardNumber: string | null;
  /** Last day the device lets them in, by its own clock (access-control firmware). */
  validUntil: string;
}

/**
 * Puts a member on the device. Access-control firmware also needs `Group=1`
 * and an authorization row for the door, or it recognizes the card and still
 * refuses it; the end date makes it refuse them on its own once the plan ends,
 * even with no internet. Time-attendance firmware ignores dates: blocking
 * there is removing the user.
 */
export function upsertUserCommands(
  dialect: ZktecoDialect,
  user: DeviceUser,
  doorNumber: number,
): string[] {
  const card = user.cardNumber ?? '';
  if (dialect === 'att') {
    return [
      `DATA UPDATE USERINFO PIN=${user.pin}\tName=${user.name}\tPri=0\tPasswd=\tCard=${card}\tGrp=1\tTZ=0000000100000000\tVerify=0`,
    ];
  }
  return [
    `DATA UPDATE user CardNo=${card}\tPin=${user.pin}\tPassword=\tGroup=1\tStartTime=20200101\tEndTime=${compactDate(user.validUntil)}\tName=${user.name}\tPrivilege=0`,
    // Doors are a bit mask on most controllers: door 1 = 1, door 2 = 2, door 3 = 4.
    `DATA UPDATE userauthorize Pin=${user.pin}\tAuthorizeTimezoneId=1\tAuthorizeDoorId=${1 << (doorNumber - 1)}`,
  ];
}

export function deleteUserCommands(dialect: ZktecoDialect, pin: number): string[] {
  if (dialect === 'att') return [`DATA DELETE USERINFO PIN=${pin}`];
  return [`DATA DELETE userauthorize Pin=${pin}`, `DATA DELETE user Pin=${pin}`];
}

/** Releases the door for `seconds`: `01` output, door, `01` lock, seconds, all in hex. */
export function openDoorCommand(doorNumber: number, seconds: number): string {
  const hex = (value: number) => value.toString(16).padStart(2, '0');
  return `CONTROL DEVICE 01${hex(doorNumber)}01${hex(Math.min(Math.max(seconds, 1), 254))}`;
}

/** Results posted to `devicecmd`: `ID=12&Return=0&CMD=DATA`, one per line. */
export function parseCommandResults(body: string): { number: number; code: number }[] {
  return body
    .split(/\r?\n/)
    .map((line) => new URLSearchParams(line.trim()))
    .filter((params) => params.has('ID') && params.has('Return'))
    .map((params) => ({ number: Number(params.get('ID')), code: Number(params.get('Return')) }))
    .filter(
      (result) =>
        Number.isSafeInteger(result.number) && result.number > 0 && Number.isFinite(result.code),
    );
}

/** One pass the device reported, before it is matched to a member. */
export interface DevicePass {
  pin: number | null;
  /** Only kept for unknown cards. */
  cardNumber: string | null;
  /** Wall-clock time where the device is, `YYYY-MM-DD HH:MM:SS`, no zone. */
  localTime: string;
  direction: AccessDirection;
  granted: boolean;
  reason: string | null;
  /** Identity of the log line, so a resent upload is stored once. */
  key: string;
}

const LOCAL_TIME = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/;

const positiveInteger = (value: string | undefined) => {
  const number = Number(value);
  return Number.isSafeInteger(number) && number > 0 ? number : null;
};

/** `ATTLOG`: `PIN \t time \t status \t verify ...`. Only successful reads are logged. */
export function parseAttendanceLog(body: string): DevicePass[] {
  const statusDirection: Record<string, AccessDirection> = {
    '0': 'in',
    '3': 'in',
    '4': 'in',
    '1': 'out',
    '2': 'out',
    '5': 'out',
  };
  return body.split(/\r?\n/).flatMap((line) => {
    const [pinText, localTime = '', status = ''] = line.trim().split('\t');
    const pin = positiveInteger(pinText);
    if (!pin || !LOCAL_TIME.test(localTime)) return [];
    return [
      {
        pin,
        cardNumber: null,
        localTime,
        direction: statusDirection[status] ?? 'unknown',
        granted: true,
        reason: null,
        key: `att|${pin}|${localTime}`,
      },
    ];
  });
}

/** Device event codes for a refusal that names someone, as our own reasons. */
const REFUSALS: Record<number, string> = {
  20: 'device_too_soon',
  21: 'device_outside_hours',
  22: 'device_outside_hours',
  23: 'device_not_authorized',
  24: 'device_anti_passback',
  27: 'device_not_registered',
  29: 'device_expired',
  30: 'device_wrong_password',
  48: 'device_not_authorized',
};

/** Codes below 20 that are not a person passing: alarms, remote open and door modes. */
const NOT_A_PASS = new Set([4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);

function rtlogFields(line: string): Map<string, string> {
  const fields = new Map<string, string>();
  for (const part of line.split('\t')) {
    const at = part.indexOf('=');
    if (at > 0) fields.set(part.slice(0, at).trim().toLowerCase(), part.slice(at + 1).trim());
  }
  return fields;
}

/**
 * `rtlog` (access-control firmware): `time=… pin=… cardno=… eventaddr=…
 * event=… inoutstatus=…`, tab separated. Codes under 20 let someone through,
 * 20 to 99 refuse them, 100 and up are the door's own sensors and alarms.
 */
export function parseRealtimeLog(body: string): DevicePass[] {
  return body.split(/\r?\n/).flatMap((line) => {
    const fields = rtlogFields(line);
    const localTime = fields.get('time') ?? '';
    const event = Number(fields.get('event'));
    if (!LOCAL_TIME.test(localTime) || !Number.isInteger(event) || event >= 100) return [];
    if (NOT_A_PASS.has(event)) return [];
    const pin = positiveInteger(fields.get('pin'));
    const card = fields.get('cardno') ?? '';
    const cardNumber = /^\d{1,20}$/.test(card) && card !== '0' ? card.replace(/^0+/, '') : null;
    if (!pin && !cardNumber) return [];
    const granted = event < 20;
    const inOut = fields.get('inoutstatus');
    return [
      {
        pin,
        cardNumber,
        localTime,
        direction: inOut === '0' ? 'in' : inOut === '1' ? 'out' : 'unknown',
        granted,
        reason: granted ? null : (REFUSALS[event] ?? 'device_refused'),
        key: `acc|${localTime}|${pin ?? `card:${cardNumber}`}|${event}|${inOut ?? ''}`,
      },
    ];
  });
}

/** A stable code per serial, so the device and GuaraniX agree on it without storing it. */
export async function sessionIdFor(secret: string, serial: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(`zkteco-session:${secret}:${serial}`),
  );
  return [...new Uint8Array(digest).slice(0, 8)]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}
