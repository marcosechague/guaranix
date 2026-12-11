import type {
  AccessDoorView,
  CreateAccessDoorInput,
  UpdateAccessDoorInput,
} from '@guaranix/shared/schemas';

export interface DoorFormValues {
  kind: 'zkteco' | 'relay';
  name: string;
  locationId: string;
  openSeconds: number;
  admitWithoutClass: boolean;
  isActive: boolean;
  deviceSerial: string;
  deviceDoorNumber: number;
  relayProvider: 'shelly_cloud' | 'webhook';
  relayEndpoint: string;
  relayDeviceId: string;
  relayChannel: number;
  relaySecret: string;
  hasRelaySecret: boolean;
}

function kindFields(values: DoorFormValues) {
  if (values.kind === 'zkteco') {
    return { deviceSerial: values.deviceSerial, deviceDoorNumber: values.deviceDoorNumber };
  }
  return {
    relayProvider: values.relayProvider,
    relayEndpoint: values.relayEndpoint,
    relayDeviceId: values.relayProvider === 'shelly_cloud' ? values.relayDeviceId : null,
    relayChannel: values.relayChannel,
  };
}

/**
 * The form as the API wants it: everything for a new door, only what changed
 * for an existing one. An empty secret on an existing door keeps the stored one.
 */
export function toDoorInput(
  values: DoorFormValues,
  door: AccessDoorView | null,
): CreateAccessDoorInput | UpdateAccessDoorInput {
  const common = {
    name: values.name.trim(),
    locationId: values.locationId,
    openSeconds: values.openSeconds,
    admitWithoutClass: values.admitWithoutClass,
  };
  const fields: Record<string, unknown> = { ...common, ...kindFields(values) };
  if (!door) {
    return {
      kind: values.kind,
      ...fields,
      ...(values.kind === 'relay' ? { relaySecret: values.relaySecret } : {}),
    } as CreateAccessDoorInput;
  }
  const changed: Record<string, unknown> = {};
  for (const [field, value] of Object.entries({ ...fields, isActive: values.isActive })) {
    if ((door as unknown as Record<string, unknown>)[field] !== value) changed[field] = value;
  }
  if (values.kind === 'relay' && values.relaySecret) changed['relaySecret'] = values.relaySecret;
  return changed as UpdateAccessDoorInput;
}
