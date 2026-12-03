import { Temporal } from '@js-temporal/polyfill';
import { z } from 'zod';
import { isTimeZone, type SleepSchedule } from '../lib/sleep-schedule';

const clockTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const sleepScheduleSchema = z.object({
  start: clockTime,
  end: clockTime,
  timezone: z.string().refine(isTimeZone, 'Choose a valid IANA time zone'),
}).strict().refine(({ start, end }) => start !== end, 'Choose different sleep and wake times');

function boundary(date: Temporal.PlainDate, time: string, timezone: string) {
  const local = date.toPlainDateTime(time);
  const zoned = local.toZonedDateTime(timezone); // First occurrence if the clock repeats.
  if (zoned.toPlainDateTime().equals(local)) return zoned.epochMilliseconds;
  // The clock skipped this time. Use the first instant after the gap.
  return zoned.add({ nanoseconds: 1 }).getTimeZoneTransition('previous')!.epochMilliseconds;
}

export function deviceRefreshSeconds(refresh: number, schedule?: SleepSchedule | null, now = Date.now()) {
  if (!schedule) return refresh;
  const { start, end } = schedule;
  // Intl also accepts aliases such as CST. Temporal requires the resolved zone.
  const timezone = new Intl.DateTimeFormat('en', { timeZone: schedule.timezone }).resolvedOptions().timeZone;
  const today = Temporal.Instant.fromEpochMilliseconds(now).toZonedDateTimeISO(timezone).toPlainDate();
  const nextPoll = now + refresh * 1000;
  // The previous day's bedtime can still be in effect after midnight.
  for (const days of [-1, 0, 1]) {
    const date = today.add({ days });
    const bedtime = boundary(date, start, timezone);
    if (bedtime > nextPoll) break;
    const wake = boundary(start > end ? date.add({ days: 1 }) : date, end, timezone);
    if (wake > now && wake > bedtime) return Math.ceil((wake - now) / 1000);
  }
  return refresh;
}
