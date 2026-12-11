import { describe, expect, it } from 'vitest';
import {
  deleteUserCommands,
  deviceEndpointOf,
  deviceName,
  dialectFromHandshake,
  handshakeBody,
  openDoorCommand,
  parseAttendanceLog,
  parseCommandResults,
  parseRealtimeLog,
  upsertUserCommands,
  utcOffsetHours,
} from './zkteco-protocol';

describe('device paths', () => {
  it('accepts the fixed paths with and without .aspx, and nothing else', () => {
    expect(deviceEndpointOf('/iclock/cdata')).toBe('cdata');
    expect(deviceEndpointOf('/iclock/getrequest.aspx')).toBe('getrequest');
    expect(deviceEndpointOf('/iclock/registry')).toBe('registry');
    expect(deviceEndpointOf('/iclock/admin')).toBeNull();
    expect(deviceEndpointOf('/iclock/cdata/extra')).toBeNull();
  });
});

describe('handshake', () => {
  it('tells the dialects apart by DeviceType, then by push version', () => {
    expect(dialectFromHandshake(new URLSearchParams('SN=A&DeviceType=acc'))).toBe('acc');
    expect(dialectFromHandshake(new URLSearchParams('SN=A&DeviceType=att'))).toBe('att');
    expect(dialectFromHandshake(new URLSearchParams('SN=A&pushver=3.1.2'))).toBe('acc');
    expect(dialectFromHandshake(new URLSearchParams('SN=A&pushver=2.4.1'))).toBe('att');
  });

  it('asks time-attendance firmware for logs after the last stamp, in local time', () => {
    const body = handshakeBody({
      serial: 'CJDE2012',
      dialect: 'att',
      logStamp: '9912',
      offsetHours: -3,
      sessionId: 'x',
    });
    expect(body).toContain('GET OPTION FROM: CJDE2012');
    expect(body).toContain('ATTLOGStamp=9912');
    expect(body).toContain('TimeZone=-3');
    expect(body).toContain('TransFlag=TransData AttLog');
  });

  it('asks access-control firmware for door events only, never its user table', () => {
    const body = handshakeBody({
      serial: 'A',
      dialect: 'acc',
      logStamp: null,
      offsetHours: -3,
      sessionId: 'abc123',
    });
    expect(body).toContain('SessionID=abc123');
    expect(body).toContain('TransTables=Transaction');
    expect(body).not.toContain('User');
  });

  it('computes the box offset from its time zone', () => {
    expect(utcOffsetHours('America/Asuncion', new Date('2026-12-11T12:00:00Z'))).toBe(-3);
    expect(utcOffsetHours('America/La_Paz', new Date('2026-12-11T12:00:00Z'))).toBe(-4);
  });
});

describe('commands', () => {
  const user = { pin: 1001, name: 'Ana G.', cardNumber: '12345678', validUntil: '2027-01-31' };

  it('writes an access-control user with group 1, an end date and the door authorization', () => {
    expect(upsertUserCommands('acc', user, 2)).toEqual([
      'DATA UPDATE user CardNo=12345678\tPin=1001\tPassword=\tGroup=1\tStartTime=20200101\tEndTime=20270131\tName=Ana G.\tPrivilege=0',
      'DATA UPDATE userauthorize Pin=1001\tAuthorizeTimezoneId=1\tAuthorizeDoorId=2',
    ]);
  });

  it('writes a time-attendance user as USERINFO and removes it to block', () => {
    expect(upsertUserCommands('att', { ...user, cardNumber: null }, 1)).toEqual([
      'DATA UPDATE USERINFO PIN=1001\tName=Ana G.\tPri=0\tPasswd=\tCard=\tGrp=1\tTZ=0000000100000000\tVerify=0',
    ]);
    expect(deleteUserCommands('att', 1001)).toEqual(['DATA DELETE USERINFO PIN=1001']);
    expect(deleteUserCommands('acc', 1001)).toEqual([
      'DATA DELETE userauthorize Pin=1001',
      'DATA DELETE user Pin=1001',
    ]);
  });

  it('opens a door for a number of seconds, in hex', () => {
    expect(openDoorCommand(1, 3)).toBe('CONTROL DEVICE 01010103');
    expect(openDoorCommand(2, 10)).toBe('CONTROL DEVICE 0102010a');
  });

  it('keeps names short, ASCII and free of field separators', () => {
    expect(deviceName('María José', 'Ñúñez')).toBe('Maria Jose N.');
    expect(deviceName('A\tB', '')).toBe('AB');
  });

  it('reads command results, one per line', () => {
    expect(parseCommandResults('ID=12&Return=0&CMD=DATA\nID=13&Return=-1002&CMD=DATA\n')).toEqual([
      { number: 12, code: 0 },
      { number: 13, code: -1002 },
    ]);
  });
});

describe('logs', () => {
  it('reads time-attendance punches with their direction', () => {
    const body = '1001\t2026-12-11 08:01:02\t0\t1\t0\t0\n1001\t2026-12-11 09:30:00\t1\t1\n0\tbad';
    expect(parseAttendanceLog(body)).toEqual([
      expect.objectContaining({ pin: 1001, direction: 'in', granted: true }),
      expect.objectContaining({ pin: 1001, direction: 'out', localTime: '2026-12-11 09:30:00' }),
    ]);
  });

  it('reads access-control events: let through, refused, unknown cards, and skips door alarms', () => {
    const lines = [
      'time=2026-12-11 08:01:02\tpin=1001\tcardno=12345678\teventaddr=1\tevent=0\tinoutstatus=0\tverifytype=4',
      'time=2026-12-11 08:02:00\tpin=1001\tcardno=12345678\teventaddr=1\tevent=29\tinoutstatus=1\tverifytype=4',
      'time=2026-12-11 08:03:00\tpin=0\tcardno=0099887766\teventaddr=1\tevent=27\tinoutstatus=0\tverifytype=4',
      'time=2026-12-11 08:04:00\tpin=0\tcardno=0\teventaddr=1\tevent=202\tinoutstatus=2\tverifytype=200',
      'time=2026-12-11 08:05:00\tpin=0\tcardno=0\teventaddr=1\tevent=8\tinoutstatus=2\tverifytype=200',
    ].join('\n');
    expect(parseRealtimeLog(lines)).toEqual([
      expect.objectContaining({ pin: 1001, granted: true, direction: 'in', reason: null }),
      expect.objectContaining({
        pin: 1001,
        granted: false,
        direction: 'out',
        reason: 'device_expired',
      }),
      expect.objectContaining({
        pin: null,
        cardNumber: '99887766',
        granted: false,
        reason: 'device_not_registered',
      }),
    ]);
  });

  it('gives the same line the same key, so a resent upload is stored once', () => {
    const line = 'time=2026-12-11 08:01:02\tpin=1001\tevent=0\tinoutstatus=0';
    expect(parseRealtimeLog(line)[0]?.key).toBe(parseRealtimeLog(line)[0]?.key);
  });
});
