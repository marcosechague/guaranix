import { and, eq } from 'drizzle-orm';
import { accessDoorCommands, bookings, charges, locations } from '@guaranix/db/schema';
import { addDays, calendarDateIn } from '@guaranix/shared';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { DoorRelayError, type DoorRelay, type RelayTarget } from '../integrations/door-relay';
import { TODAY, bookingWorld, hoursFromNow } from '../testing/booking-helpers';
import { expectServiceError } from '../testing/expectations';
import { createServiceFixture, type ServiceFixture } from '../testing/service-fixture';
import { setMemberAccess } from './access-credentials';
import { createAccessDoor, listAccessDoors, updateAccessDoor } from './access-doors';
import { listAccessActivity, listUnknownCards } from './access-events';
import { bookClass } from './bookings';
import { issueOwnCheckInPass } from './check-ins';
import { checkInAtEntrance, openDoorManually } from './door-access';
import { handleDeviceRequest } from './zkteco-device';
import type { DeviceEndpoint } from './zkteco-protocol';

const SECRET = 'test-auth-secret';

let fixture: ServiceFixture;
let world: ReturnType<typeof bookingWorld>;
let otherWorld: ReturnType<typeof bookingWorld>;
let locationId: string;
const pulses: { target: RelayTarget; seconds: number }[] = [];
let relayDown = false;
const relay: DoorRelay = {
  async pulse(target, seconds) {
    if (relayDown) throw new DoorRelayError('relay_unreachable');
    pulses.push({ target, seconds });
  },
};
const deps = { relay, authSecret: SECRET };

beforeAll(async () => {
  fixture = await createServiceFixture();
  world = bookingWorld(fixture, fixture.boxA);
  otherWorld = bookingWorld(fixture, fixture.boxB);
  const [location] = await fixture.system((transaction) =>
    transaction
      .select()
      .from(locations)
      .where(and(eq(locations.boxId, fixture.boxA.boxId), eq(locations.isDefault, true))),
  );
  if (!location) throw new Error('Default location missing');
  locationId = location.id;
});

beforeEach(async () => {
  pulses.length = 0;
  relayDown = false;
  await world.setPolicy({
    bookingOpensHoursBefore: 168,
    bookingClosesMinutesBefore: 0,
    checkInDeskEnabled: true,
  });
});

afterAll(async () => {
  await fixture.close();
});

let serialCounter = 0;
const newSerial = () => `TESTSN${(serialCounter += 1).toString().padStart(4, '0')}`;

let day = 0;
/** Each test runs on its own day, so classes and plans of other tests stay out of the way. */
function freshDay() {
  day += 1;
  const now = hoursFromNow(day * 24);
  const today = addDays(TODAY, day);
  return { now, today, at: (hours: number) => new Date(now.getTime() + hours * 3_600_000) };
}

function zktecoDoor(serial = newSerial(), now = new Date()) {
  return world.as(
    'box_owner',
    (context) =>
      createAccessDoor(context, SECRET, {
        kind: 'zkteco',
        name: `Molinete ${serial}`,
        locationId,
        deviceSerial: serial,
        deviceDoorNumber: 1,
        openSeconds: 3,
        admitWithoutClass: false,
      }),
    now,
  );
}

function relayDoor(admitWithoutClass = false) {
  serialCounter += 1;
  return world.as('box_owner', (context) =>
    createAccessDoor(context, SECRET, {
      kind: 'relay',
      name: `Puerta ${serialCounter}`,
      locationId,
      relayProvider: 'shelly_cloud',
      relayEndpoint: 'https://shelly-99-eu.shelly.cloud',
      relayDeviceId: 'a8032ab12345',
      relayChannel: 0,
      relaySecret: 'shelly-auth-key',
      openSeconds: 4,
      admitWithoutClass,
    }),
  );
}

function device(
  serial: string,
  endpoint: DeviceEndpoint,
  now: Date,
  options: { method?: string; query?: string; body?: string } = {},
) {
  return handleDeviceRequest(
    fixture.database,
    SECRET,
    {
      method: options.method ?? 'GET',
      endpoint,
      query: new URLSearchParams(`SN=${serial}&${options.query ?? ''}`),
      body: options.body ?? '',
    },
    now,
  );
}

/** A member with a card and a plan that started today (its first charge is due today, not late). */
async function memberWithCard(today: string, cardNumber: string | null) {
  const member = await world.memberWith(await world.createPlanOf({ kind: 'unlimited' }), today);
  const access = await world.as('reception', (context) =>
    setMemberAccess(context, member.member.id, { cardNumber }),
  );
  if (access.pin === null) throw new Error('No PIN was assigned');
  return { ...member, pin: access.pin };
}

const commandBodies = (response: { body: string }) =>
  response.body === 'OK'
    ? []
    : response.body.split('\n').map((line) => line.split(':').slice(2).join(':'));

describe('doors', () => {
  it('lets only managers create doors, and never returns the relay secret', async () => {
    await expectServiceError(
      world.as('coach', (context) =>
        createAccessDoor(context, SECRET, {
          kind: 'zkteco',
          name: 'X',
          locationId,
          deviceSerial: newSerial(),
          deviceDoorNumber: 1,
          openSeconds: 3,
          admitWithoutClass: false,
        }),
      ),
      'forbidden',
    );
    const door = await relayDoor();
    expect(door).toMatchObject({ kind: 'relay', hasRelaySecret: true });
    expect(JSON.stringify(door)).not.toContain('shelly-auth-key');
  });

  it('keeps doors inside their box, and a serial in only one box', async () => {
    const serial = newSerial();
    const door = await zktecoDoor(serial);
    const seenByB = await otherWorld.as('box_owner', (context) => listAccessDoors(context));
    expect(seenByB.map((row) => row.id)).not.toContain(door.id);
    await expectServiceError(
      otherWorld.as('box_owner', (context) =>
        updateAccessDoor(context, SECRET, door.id, { name: 'Mía' }),
      ),
      'access_door_not_found',
    );
    // Box B's location id is unknown here, so it uses its own default through a fresh lookup.
    const [otherLocation] = await fixture.system((transaction) =>
      transaction
        .select()
        .from(locations)
        .where(and(eq(locations.boxId, fixture.boxB.boxId), eq(locations.isDefault, true))),
    );
    await expectServiceError(
      otherWorld.as('box_owner', (context) =>
        createAccessDoor(context, SECRET, {
          kind: 'zkteco',
          name: 'Robado',
          locationId: otherLocation?.id ?? '',
          deviceSerial: serial,
          deviceDoorNumber: 1,
          openSeconds: 3,
          admitWithoutClass: false,
        }),
      ),
      'device_serial_taken',
    );
  });

  it('refuses fields of the other kind', async () => {
    const door = await zktecoDoor();
    await expectServiceError(
      world.as('box_owner', (context) =>
        updateAccessDoor(context, SECRET, door.id, { relaySecret: 'x' }),
      ),
      'access_door_kind_mismatch',
    );
  });
});

describe('member credentials', () => {
  it('gives PINs from 1001 up, keeps them, and refuses a card someone else has', async () => {
    const { today } = freshDay();
    const first = await memberWithCard(today, '5550001');
    const second = await memberWithCard(today, null);
    expect(second.pin).toBeGreaterThan(first.pin);
    expect(first.pin).toBeGreaterThanOrEqual(1001);
    const again = await world.as('reception', (context) =>
      setMemberAccess(context, first.member.id, { cardNumber: '5550009' }),
    );
    expect(again.pin).toBe(first.pin);
    await expectServiceError(
      world.as('reception', (context) =>
        setMemberAccess(context, second.member.id, { cardNumber: '5550009' }),
      ),
      'access_card_taken',
    );
    await expectServiceError(
      world.as('coach', (context) =>
        setMemberAccess(context, second.member.id, { cardNumber: null }),
      ),
      'forbidden',
    );
  });
});

describe('ZKTeco device', () => {
  it('ignores serials no box registered', async () => {
    expect(await device('NOBODY123', 'getrequest', new Date())).toEqual({
      status: 401,
      body: 'UNKNOWN DEVICE',
    });
  });

  it('learns the dialect, sends allowed members and blocks the ones who owe', async () => {
    const { now, today } = freshDay();
    const serial = newSerial();
    const door = await zktecoDoor(serial, now);
    const payer = await memberWithCard(today, '7001');
    const debtor = await memberWithCard(today, '7002');
    await fixture.system((transaction) =>
      transaction.insert(charges).values({
        boxId: fixture.boxA.boxId,
        memberId: debtor.member.id,
        description: 'Cuota vieja',
        amountGs: 150_000,
        dueOn: addDays(today, -5),
      }),
    );

    // Before the handshake nothing is sent: the dialect decides the commands.
    expect(await device(serial, 'getrequest', now)).toEqual({ status: 200, body: 'OK' });
    const handshake = await device(serial, 'cdata', now, {
      query: 'options=all&pushver=3.1.2&DeviceType=acc',
    });
    expect(handshake.body).toContain('SessionID=');

    const poll = await device(serial, 'getrequest', now);
    const bodies = commandBodies(poll);
    expect(
      bodies.some((body) => body.includes(`Pin=${payer.pin}`) && body.includes('CardNo=7001')),
    ).toBe(true);
    expect(bodies.some((body) => body.includes(`Pin=${debtor.pin}`))).toBe(false);
    expect(poll.body).toMatch(/^C:\d+:DATA UPDATE user /);

    // The device confirms; the door shows nothing pending.
    const numbers = poll.body.split('\n').map((line) => line.split(':')[1]);
    await device(serial, 'devicecmd', now, {
      method: 'POST',
      body: numbers.map((number) => `ID=${number}&Return=0&CMD=DATA`).join('\n'),
    });
    const [listed] = (await world.as('box_owner', (context) => listAccessDoors(context))).filter(
      (row) => row.id === door.id,
    );
    expect(listed).toMatchObject({ deviceDialect: 'acc', failedCommands: 0 });

    // The payer stops paying: the next comparison removes them from the device.
    await fixture.system((transaction) =>
      transaction.insert(charges).values({
        boxId: fixture.boxA.boxId,
        memberId: payer.member.id,
        description: 'Cuota vencida',
        amountGs: 100_000,
        dueOn: addDays(today, -1),
      }),
    );
    const later = new Date(now.getTime() + 10 * 60_000);
    const next = commandBodies(await device(serial, 'getrequest', later));
    expect(next).toContain(`DATA DELETE user Pin=${payer.pin}`);
  });

  it('stores passes once, marks the booked class, and keeps unknown cards for the front desk', async () => {
    const { now, today, at } = freshDay();
    const serial = newSerial();
    await zktecoDoor(serial, now);
    await device(serial, 'cdata', now, { query: 'options=all&DeviceType=acc' });
    const member = await memberWithCard(today, '8001');
    const classRow = await world.createClass({ startsAt: at(0.25), locationId });
    await member.act((context) => bookClass(context, { classId: classRow.id }), now);

    const timezone = 'America/Asuncion';
    const local = new Intl.DateTimeFormat('sv-SE', {
      timeZone: timezone,
      dateStyle: 'short',
      timeStyle: 'medium',
    }).format(now);
    const body = [
      `time=${local}\tpin=${member.pin}\tcardno=8001\teventaddr=1\tevent=0\tinoutstatus=0\tverifytype=4`,
      `time=${local}\tpin=0\tcardno=4242\teventaddr=1\tevent=27\tinoutstatus=0\tverifytype=4`,
    ].join('\n');
    const upload = () =>
      device(serial, 'cdata', now, { method: 'POST', query: 'table=rtlog', body });
    expect(await upload()).toEqual({ status: 200, body: 'OK' });
    await upload();

    const [booking] = await fixture.system((transaction) =>
      transaction
        .select()
        .from(bookings)
        .where(and(eq(bookings.classId, classRow.id), eq(bookings.memberId, member.member.id))),
    );
    expect(booking?.status).toBe('attended');

    const activity = await world.as(
      'reception',
      (context) => listAccessActivity(context, { date: calendarDateIn(timezone, now) }),
      now,
    );
    const mine = activity.events.filter((event) => event.member?.id === member.member.id);
    expect(mine).toHaveLength(1);
    expect(mine[0]).toMatchObject({ granted: true, direction: 'in', source: 'device' });
    expect(activity.insideNow).toBeGreaterThanOrEqual(1);

    const cards = await world.as('reception', (context) => listUnknownCards(context), now);
    expect(cards.map((card) => card.cardNumber)).toContain('4242');
  });

  it('queues a remote open first in line', async () => {
    const { now } = freshDay();
    const serial = newSerial();
    const door = await zktecoDoor(serial, now);
    expect(
      await world.as('reception', (context) => openDoorManually(context, deps, door.id), now),
    ).toEqual({ status: 'queued' });
    const [command] = await fixture.system((transaction) =>
      transaction.select().from(accessDoorCommands).where(eq(accessDoorCommands.doorId, door.id)),
    );
    expect(command).toMatchObject({ body: 'CONTROL DEVICE 01010103', isUrgent: true });
  });
});

describe('relay door at the entrance', () => {
  async function passOf(
    member: { act: Awaited<ReturnType<typeof world.memberWith>>['act'] },
    now: Date,
  ) {
    const { pass } = await member.act((context) => issueOwnCheckInPass(context, SECRET), now);
    return pass;
  }

  it('opens on a yes with the opened Shelly key, and records the entry', async () => {
    const { now, today, at } = freshDay();
    const door = await relayDoor();
    const member = await world.memberWith(await world.createPlanOf({ kind: 'unlimited' }), today);
    const classRow = await world.createClass({ startsAt: at(0.25), locationId });
    await member.act((context) => bookClass(context, { classId: classRow.id }), now);

    const pass = await passOf(member, now);
    const answer = await world.as(
      'reception',
      (context) => checkInAtEntrance(context, deps, { pass, doorId: door.id }),
      now,
    );
    expect(answer).toMatchObject({ result: { outcome: 'checked_in' }, door: { status: 'opened' } });
    expect(pulses).toEqual([
      {
        target: expect.objectContaining({ secret: 'shelly-auth-key', deviceId: 'a8032ab12345' }),
        seconds: 4,
      },
    ]);
  });

  it('stays shut on a no, and reports a relay that does not answer without losing the check-in', async () => {
    const { now, today, at } = freshDay();
    const door = await relayDoor();
    const stranger = await world.memberWith(undefined, today);
    const strangerPass = await passOf(stranger, now);
    const refused = await world.as(
      'reception',
      (context) => checkInAtEntrance(context, deps, { pass: strangerPass, doorId: door.id }),
      now,
    );
    expect(refused).toMatchObject({ result: { outcome: 'denied' }, door: null });
    expect(pulses).toHaveLength(0);

    relayDown = true;
    const member = await world.memberWith(await world.createPlanOf({ kind: 'unlimited' }), today);
    const classRow = await world.createClass({ startsAt: at(0.25), locationId });
    await member.act((context) => bookClass(context, { classId: classRow.id }), now);
    const pass = await passOf(member, now);
    const answer = await world.as(
      'reception',
      (context) => checkInAtEntrance(context, deps, { pass, doorId: door.id }),
      now,
    );
    expect(answer).toMatchObject({
      result: { outcome: 'checked_in' },
      door: { status: 'failed', error: 'relay_unreachable' },
    });
  });

  it('lets a member with a valid plan in without a class when the door allows it', async () => {
    const { now, today } = freshDay();
    const strict = await relayDoor(false);
    const openGym = await relayDoor(true);
    const member = await world.memberWith(await world.createPlanOf({ kind: 'unlimited' }), today);
    const pass = await passOf(member, now);
    const at = (doorId: string) =>
      world.as('reception', (context) => checkInAtEntrance(context, deps, { pass, doorId }), now);
    expect(await at(strict.id)).toMatchObject({
      result: { outcome: 'denied', reason: 'no_class_now' },
    });
    expect(await at(openGym.id)).toMatchObject({
      result: { outcome: 'entered', member: { id: member.member.id } },
      door: { status: 'opened' },
    });
  });
});
