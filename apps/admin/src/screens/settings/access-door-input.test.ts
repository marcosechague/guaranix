import type { AccessDoorView } from '@guaranix/shared/schemas';
import { describe, expect, it } from 'vitest';
import { type DoorFormValues, toDoorInput } from './access-door-input';

const values: DoorFormValues = {
  kind: 'relay',
  name: ' Puerta ',
  locationId: 'loc-1',
  openSeconds: 3,
  admitWithoutClass: false,
  isActive: true,
  deviceSerial: '',
  deviceDoorNumber: 1,
  relayProvider: 'shelly_cloud',
  relayEndpoint: 'https://shelly-1-eu.shelly.cloud',
  relayDeviceId: 'abc',
  relayChannel: 0,
  relaySecret: 'key',
  hasRelaySecret: false,
};

const stored = {
  id: 'door-1',
  kind: 'relay',
  name: 'Puerta',
  locationId: 'loc-1',
  openSeconds: 3,
  admitWithoutClass: false,
  isActive: true,
  deviceSerial: null,
  deviceDoorNumber: 1,
  relayProvider: 'shelly_cloud',
  relayEndpoint: 'https://shelly-1-eu.shelly.cloud',
  relayDeviceId: 'abc',
  relayChannel: 0,
  hasRelaySecret: true,
} as AccessDoorView;

describe('toDoorInput', () => {
  it('sends everything for a new relay door, secret included', () => {
    expect(toDoorInput(values, null)).toMatchObject({
      kind: 'relay',
      name: 'Puerta',
      relaySecret: 'key',
      relayDeviceId: 'abc',
    });
  });

  it('sends only what changed, and keeps the stored secret when left empty', () => {
    expect(toDoorInput({ ...values, relaySecret: '', openSeconds: 5 }, stored)).toEqual({
      openSeconds: 5,
    });
  });

  it('sends a ZKTeco door without relay fields', () => {
    const input = toDoorInput({ ...values, kind: 'zkteco', deviceSerial: 'CJDE2012' }, null);
    expect(input).toMatchObject({ kind: 'zkteco', deviceSerial: 'CJDE2012' });
    expect(input).not.toHaveProperty('relaySecret');
  });
});
