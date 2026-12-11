import type { AccessDoorView } from '@guaranix/shared/schemas';
import { describe, expect, it } from 'vitest';
import { doorStatus } from './door-status';

const NOW = Date.parse('2026-12-11T15:00:00Z');
const door = {
  kind: 'zkteco',
  isActive: true,
  lastSeenAt: null,
} as AccessDoorView;

describe('doorStatus', () => {
  it('waits for a device that never called in', () => {
    expect(doorStatus(door, 'America/Asuncion', NOW).tone).toBe('warning');
  });

  it('shows a device that polled a minute ago as connected', () => {
    const seen = { ...door, lastSeenAt: '2026-12-11T14:59:00Z' };
    expect(doorStatus(seen, 'America/Asuncion', NOW)).toMatchObject({ tone: 'success' });
  });

  it('shows when an offline device was last seen, in the box time', () => {
    const seen = { ...door, lastSeenAt: '2026-12-11T13:00:00Z' };
    expect(doorStatus(seen, 'America/Asuncion', NOW).label).toContain('10:00');
  });
});
