import { dateOfInstant, formatShortDate, formatTimeIn, t } from '@guaranix/shared';
import type { AccessDoorView } from '@guaranix/shared/schemas';

/** A ZKTeco device polls every few seconds: a couple of minutes of silence means it is offline. */
const ONLINE_WITHIN_MS = 2 * 60_000;

export interface DoorStatus {
  tone: 'success' | 'warning' | 'neutral';
  label: string;
}

/** What the door row says about the device: connected, last seen, or never connected. */
export function doorStatus(door: AccessDoorView, timeZone: string, now: number): DoorStatus {
  if (!door.isActive) return { tone: 'neutral', label: t('admin.accessDoors.inactive') };
  if (door.kind === 'relay') {
    return { tone: 'success', label: t('admin.accessDoors.relayReady') };
  }
  if (!door.lastSeenAt) return { tone: 'warning', label: t('admin.accessDoors.waiting') };
  if (now - Date.parse(door.lastSeenAt) < ONLINE_WITHIN_MS) {
    return { tone: 'success', label: t('admin.accessDoors.online') };
  }
  const time = `${formatShortDate(dateOfInstant(timeZone, door.lastSeenAt))} ${formatTimeIn(timeZone, door.lastSeenAt)}`;
  return { tone: 'warning', label: t('admin.accessDoors.lastSeen', { time }) };
}
