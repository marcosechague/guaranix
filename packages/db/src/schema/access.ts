import { sql } from 'drizzle-orm';
import {
  bigint,
  boolean,
  check,
  date,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import {
  accessCommandStatusEnum,
  accessDirectionEnum,
  accessDoorKindEnum,
  accessEventSourceEnum,
  relayProviderEnum,
  zktecoDialectEnum,
} from './enums';
import { locations } from './locations';
import { members } from './people';
import { users } from './platform';
import { sameBoxReference, tenantColumns, tenantIsolationPolicy, tenantKey } from './tenant';

/**
 * A turnstile or door at one location (decision 0019). `zkteco` controllers dial
 * in to GuaraniX by themselves (ADMS push) and keep their own list of who may
 * pass; `relay` doors are a wifi relay on the open-button input that GuaraniX
 * pulses when the entrance tablet admits someone.
 */
export const accessDoors = pgTable(
  'access_doors',
  {
    ...tenantColumns(),
    locationId: uuid().notNull(),
    name: text().notNull(),
    kind: accessDoorKindEnum().notNull(),
    isActive: boolean().notNull().default(true),
    /** How long the door stays released after an "open". */
    openSeconds: integer().notNull().default(3),
    /**
     * Lets members in through the entrance tablet even with no class right now
     * (open gym), as long as their plan is valid at this location.
     */
    admitWithoutClass: boolean().notNull().default(false),
    /** ZKTeco serial number: the only thing the device says about itself. Unique across boxes. */
    deviceSerial: text(),
    /** Which door of the controller this is (a C3-200 has two). */
    deviceDoorNumber: integer().notNull().default(1),
    /** Learned from the device's handshake. */
    deviceDialect: zktecoDialectEnum(),
    /** Time-attendance firmware resends logs after this stamp; we keep the last one it told us. */
    deviceLogStamp: text(),
    lastSeenAt: timestamp({ withTimezone: true }),
    /** Last time the list of allowed members was compared with what the device holds. */
    lastSyncedAt: timestamp({ withTimezone: true }),
    relayProvider: relayProviderEnum(),
    /** Shelly Cloud server (`https://shelly-xx-eu.shelly.cloud`) or the webhook URL. */
    relayEndpoint: text(),
    /** Shelly device id; unused for webhooks. */
    relayDeviceId: text(),
    relayChannel: integer().notNull().default(0),
    /** Shelly auth key or webhook secret, AES-GCM sealed (never returned by the API). */
    relaySecretSealed: text(),
  },
  (table) => [
    tenantKey('access_doors', table.boxId, table.id),
    unique('access_doors_box_id_name_unique').on(table.boxId, table.name),
    uniqueIndex('access_doors_device_serial_unique')
      .on(table.deviceSerial)
      .where(sql`${table.deviceSerial} is not null`),
    sameBoxReference(
      'access_doors_location_fk',
      [table.boxId, table.locationId],
      [locations.boxId, locations.id],
    ),
    check('access_doors_open_seconds_range', sql`${table.openSeconds} between 1 and 30`),
    check('access_doors_door_number_range', sql`${table.deviceDoorNumber} between 1 and 4`),
    check('access_doors_relay_channel_range', sql`${table.relayChannel} between 0 and 3`),
    check(
      'access_doors_kind_fields',
      sql`(${table.kind} = 'zkteco' and ${table.deviceSerial} is not null) or (${table.kind} = 'relay' and ${table.relayProvider} is not null and ${table.relayEndpoint} is not null)`,
    ),
    tenantIsolationPolicy(table.boxId),
  ],
);

/**
 * How a member identifies at a turnstile: a numeric PIN (the user id on the
 * device) and, optionally, the number of their RFID card.
 */
export const accessCredentials = pgTable(
  'access_credentials',
  {
    ...tenantColumns(),
    memberId: uuid().notNull(),
    pin: integer().notNull(),
    cardNumber: text(),
  },
  (table) => [
    tenantKey('access_credentials', table.boxId, table.id),
    unique('access_credentials_box_id_member_id_unique').on(table.boxId, table.memberId),
    unique('access_credentials_box_id_pin_unique').on(table.boxId, table.pin),
    unique('access_credentials_box_id_card_number_unique').on(table.boxId, table.cardNumber),
    sameBoxReference(
      'access_credentials_member_fk',
      [table.boxId, table.memberId],
      [members.boxId, members.id],
    ),
    check('access_credentials_pin_range', sql`${table.pin} between 1 and 999999999`),
    check('access_credentials_card_format', sql`${table.cardNumber} ~ '^[0-9]{1,20}$'`),
    tenantIsolationPolicy(table.boxId),
  ],
);

/**
 * What GuaraniX last told a ZKTeco device about each member. Comparing it with
 * who should be allowed now gives the commands to send; no row means the member
 * is not on the device.
 */
export const accessDoorMembers = pgTable(
  'access_door_members',
  {
    ...tenantColumns(),
    doorId: uuid().notNull(),
    memberId: uuid().notNull(),
    pin: integer().notNull(),
    cardNumber: text(),
    /** The device lets them in until this day, by its own clock, even offline. */
    validUntil: date().notNull(),
  },
  (table) => [
    tenantKey('access_door_members', table.boxId, table.id),
    unique('access_door_members_door_member_unique').on(table.doorId, table.memberId),
    sameBoxReference(
      'access_door_members_door_fk',
      [table.boxId, table.doorId],
      [accessDoors.boxId, accessDoors.id],
    ),
    sameBoxReference(
      'access_door_members_member_fk',
      [table.boxId, table.memberId],
      [members.boxId, members.id],
    ),
    tenantIsolationPolicy(table.boxId),
  ],
);

/** Commands waiting for a ZKTeco device to ask for them (`/iclock/getrequest`). */
export const accessDoorCommands = pgTable(
  'access_door_commands',
  {
    ...tenantColumns(),
    doorId: uuid().notNull(),
    /** The `C:<number>:` the device echoes back with the result. */
    number: bigint({ mode: 'number' }).generatedAlwaysAsIdentity().notNull(),
    body: text().notNull(),
    status: accessCommandStatusEnum().notNull().default('pending'),
    /** Remote opens go before list changes. */
    isUrgent: boolean().notNull().default(false),
    /** Whose row this command changes, so a failure can be retried on the next sync. */
    memberId: uuid(),
    sentAt: timestamp({ withTimezone: true }),
    finishedAt: timestamp({ withTimezone: true }),
    resultCode: integer(),
  },
  (table) => [
    tenantKey('access_door_commands', table.boxId, table.id),
    unique('access_door_commands_number_unique').on(table.number),
    index('access_door_commands_door_status_idx').on(table.doorId, table.status),
    sameBoxReference(
      'access_door_commands_door_fk',
      [table.boxId, table.doorId],
      [accessDoors.boxId, accessDoors.id],
    ),
    tenantIsolationPolicy(table.boxId),
  ],
);

/** Every pass through a door, in or out, let through or refused. Written once. */
export const accessEvents = pgTable(
  'access_events',
  {
    ...tenantColumns(),
    doorId: uuid().notNull(),
    memberId: uuid(),
    direction: accessDirectionEnum().notNull(),
    granted: boolean().notNull(),
    source: accessEventSourceEnum().notNull(),
    /** Why it was refused: a check-in denial or a device event. */
    reason: text(),
    /** Only for cards nobody has, so staff can assign the card they just tapped. */
    cardNumber: text(),
    /** Device log line identity, so a resent upload is stored once. */
    deviceEventKey: text(),
    /** Staff who pressed "open". */
    userId: uuid().references(() => users.id),
    occurredAt: timestamp({ withTimezone: true }).notNull(),
  },
  (table) => [
    tenantKey('access_events', table.boxId, table.id),
    unique('access_events_door_device_key_unique').on(table.doorId, table.deviceEventKey),
    index('access_events_box_occurred_idx').on(table.boxId, table.occurredAt),
    sameBoxReference(
      'access_events_door_fk',
      [table.boxId, table.doorId],
      [accessDoors.boxId, accessDoors.id],
    ),
    sameBoxReference(
      'access_events_member_fk',
      [table.boxId, table.memberId],
      [members.boxId, members.id],
    ),
    tenantIsolationPolicy(table.boxId),
  ],
);
