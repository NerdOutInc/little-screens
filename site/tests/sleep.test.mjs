import test from 'node:test';
import assert from 'node:assert/strict';
import { loadServer } from './load-server.mjs';

const { deviceRefreshSeconds, sleepScheduleSchema } = loadServer('sleep');
const overnight = { start: '22:00', end: '07:00', timezone: 'America/Chicago' };
function expectWake(now, wake, schedule = overnight, refresh = 300) {
  const epoch = Date.parse(now);
  assert.equal(epoch + deviceRefreshSeconds(refresh, schedule, epoch) * 1000, Date.parse(wake));
}

test('ordinary polling and disabled schedules preserve the configured interval', () => {
  for (const schedule of [null, undefined, overnight]) {
    assert.equal(deviceRefreshSeconds(120, schedule, Date.parse('2026-11-10T18:00Z')), 120);
  }
});

test('overnight windows start inclusively, skip the bedtime poll, and resume at wake time', () => {
  const wake = '2026-12-02T07:00-06:00';
  for (const now of ['2026-12-01T21:55-06:00', '2026-12-01T22:00-06:00', '2026-12-02T03:00-06:00', '2026-12-02T06:59:59-06:00']) {
    expectWake(now, wake);
  }
  expectWake(wake, '2026-12-02T07:05-06:00');
  assert.equal(deviceRefreshSeconds(300, overnight, Date.parse('2026-12-02T06:59:59.750-06:00')), 1);
});

test('daytime sleep, midnight boundaries, and long polling intervals', () => {
  const day = { start: '13:00', end: '14:30', timezone: 'Asia/Kathmandu' };
  expectWake('2026-12-02T12:59+05:45', '2026-12-02T14:30+05:45', day);
  expectWake('2026-12-02T09:00+05:45', '2026-12-02T14:30+05:45', day, 86400);
  expectWake('2026-12-02T23:58Z', '2026-12-03T01:00Z', { start: '00:00', end: '01:00', timezone: 'UTC' });
  expectWake('2026-12-02T23:59Z', '2026-12-03T00:00Z', { start: '23:00', end: '00:00', timezone: 'UTC' });
});

test('uses the resolved zone for schedule aliases accepted by Intl', () => {
  const alias = { ...overnight, timezone: 'CST' };
  if (sleepScheduleSchema.safeParse(alias).success) {
    expectWake('2026-12-02T03:00-06:00', '2026-12-02T07:00-06:00', alias);
  }
});

test('sleep follows spring and fall clock changes', () => {
  expectWake('2026-03-07T22:00-06:00', '2026-03-08T07:00-05:00');
  expectWake('2026-10-31T22:00-05:00', '2026-11-01T07:00-06:00');
  expectWake('2026-03-08T01:59-06:00', '2026-03-08T03:00-05:00', { ...overnight, end: '02:30' });
  expectWake('2026-03-08T01:59-06:00', '2026-03-08T03:04-05:00', { ...overnight, start: '02:15', end: '02:30' });
  expectWake('2026-11-01T01:25-05:00', '2026-11-01T01:30-05:00', { ...overnight, end: '01:30' });
  expectWake('2026-11-01T01:00-06:00', '2026-11-01T01:05-06:00', { ...overnight, end: '01:30' });
});

test('accepts only distinct clock times and valid named time zones', () => {
  assert.ok(sleepScheduleSchema.safeParse(overnight).success);
  for (const overrides of [{ start: '2:00' }, { end: '24:00' }, { start: '12:60' }, { end: '22:00' }, { timezone: '' }, { timezone: 'Mars/Olympus' }, { timezone: '+03:00' }, { extra: true }]) {
    assert.equal(sleepScheduleSchema.safeParse({ ...overnight, ...overrides }).success, false);
  }
});
