import { z } from 'zod';
import {
  RELAY_PROVIDERS,
  type AccessDirection,
  type AccessDoorKind,
  type AccessEventSource,
  type RelayProvider,
  type ZktecoDialect,
} from '../domain/enums';
import { calendarDateSchema, idSchema, nameSchema } from './common';

/** What the serial label on a ZKTeco controller says, e.g. `CJDE201260012`. */
export const deviceSerialSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9]{6,40}$/);

/** The number a ZKTeco reader gets from an RFID card: digits only. */
export const accessCardNumberSchema = z
  .string()
  .trim()
  .regex(/^\d{1,20}$/)
  .transform((value) => value.replace(/^0+(?=\d)/, ''));

const openSecondsSchema = z.number().int().min(1).max(30);
const relayEndpointSchema = z.url({ protocol: /^https$/ }).max(500);
const relaySecretSchema = z.string().trim().min(1).max(500);

/** Fields every door has; the kind decides which of the rest are required. */
const doorBaseSchema = z.object({
  name: nameSchema,
  locationId: idSchema,
  openSeconds: openSecondsSchema.default(3),
  admitWithoutClass: z.boolean().default(false),
});

const zktecoFieldsSchema = z.object({
  kind: z.literal('zkteco'),
  deviceSerial: deviceSerialSchema,
  deviceDoorNumber: z.number().int().min(1).max(4).default(1),
});

const relayFieldsSchema = z.object({
  kind: z.literal('relay'),
  relayProvider: z.enum(RELAY_PROVIDERS),
  relayEndpoint: relayEndpointSchema,
  /** Shelly's device id. Not used by webhooks. */
  relayDeviceId: z.string().trim().max(80).nullable().default(null),
  relayChannel: z.number().int().min(0).max(3).default(0),
  relaySecret: relaySecretSchema,
});

const needsDeviceId = (value: { relayProvider?: RelayProvider; relayDeviceId?: string | null }) =>
  value.relayProvider !== 'shelly_cloud' || Boolean(value.relayDeviceId);

export const createAccessDoorSchema = z
  .discriminatedUnion('kind', [
    doorBaseSchema.extend(zktecoFieldsSchema.shape),
    doorBaseSchema.extend(relayFieldsSchema.shape),
  ])
  .refine((door) => door.kind !== 'relay' || needsDeviceId(door), { path: ['relayDeviceId'] });

export type CreateAccessDoorInput = z.infer<typeof createAccessDoorSchema>;

/**
 * Only what changed. The kind is fixed once created; a relay secret left out
 * keeps the stored one (the API never sends it back).
 */
export const updateAccessDoorSchema = z.object({
  name: nameSchema.optional(),
  locationId: idSchema.optional(),
  isActive: z.boolean().optional(),
  openSeconds: openSecondsSchema.optional(),
  admitWithoutClass: z.boolean().optional(),
  deviceSerial: deviceSerialSchema.optional(),
  deviceDoorNumber: z.number().int().min(1).max(4).optional(),
  relayProvider: z.enum(RELAY_PROVIDERS).optional(),
  relayEndpoint: relayEndpointSchema.optional(),
  relayDeviceId: z.string().trim().max(80).nullable().optional(),
  relayChannel: z.number().int().min(0).max(3).optional(),
  relaySecret: relaySecretSchema.optional(),
});

export type UpdateAccessDoorInput = z.infer<typeof updateAccessDoorSchema>;

/** Front desk assigns (or clears) the RFID card a member taps on the turnstile. */
export const accessCredentialSchema = z.object({
  cardNumber: accessCardNumberSchema.nullable(),
});

export type AccessCredentialInput = z.infer<typeof accessCredentialSchema>;

export const accessEventsQuerySchema = z.object({
  date: calendarDateSchema,
  locationId: idSchema.optional(),
});

export type AccessEventsQuery = z.infer<typeof accessEventsQuerySchema>;

// Response shapes (JSON: dates are ISO strings).

/** A door as the panel sees it. Secrets never leave the API: only whether one is set. */
export interface AccessDoorView {
  id: string;
  locationId: string;
  name: string;
  kind: AccessDoorKind;
  isActive: boolean;
  openSeconds: number;
  admitWithoutClass: boolean;
  deviceSerial: string | null;
  deviceDoorNumber: number;
  deviceDialect: ZktecoDialect | null;
  lastSeenAt: string | null;
  lastSyncedAt: string | null;
  relayProvider: RelayProvider | null;
  relayEndpoint: string | null;
  relayDeviceId: string | null;
  relayChannel: number;
  hasRelaySecret: boolean;
  /** ZKTeco: list changes the device has not confirmed yet, and the ones it refused. */
  pendingCommands: number;
  failedCommands: number;
}

export interface AccessEventView {
  id: string;
  doorId: string;
  doorName: string;
  locationId: string;
  member: { id: string; firstName: string; lastName: string } | null;
  direction: AccessDirection;
  granted: boolean;
  source: AccessEventSource;
  reason: string | null;
  cardNumber: string | null;
  occurredAt: string;
}

/** The day at the doors: every pass, and who is inside now by their last pass. */
export interface AccessActivityView {
  events: AccessEventView[];
  insideNow: number;
  entries: number;
  exits: number;
  refused: number;
}

export interface MemberAccessView {
  pin: number | null;
  cardNumber: string | null;
}

/** A card tapped on a turnstile that no member has, to assign from the member's profile. */
export interface UnknownCardView {
  cardNumber: string;
  doorName: string;
  occurredAt: string;
}

/** What happened to the door after the entrance admitted (or staff opened) someone. */
export type DoorOpenOutcome =
  | { status: 'opened' }
  /** ZKTeco: queued; the device picks it up on its next poll (a couple of seconds). */
  | { status: 'queued' }
  | { status: 'failed'; error: string };
