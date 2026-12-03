export type SleepSchedule = {
  start: string;
  end: string;
  timezone: string;
};

export function isTimeZone(value: string) {
  if (!/^[A-Za-z][A-Za-z0-9_+./-]{0,99}$/.test(value)) return false;
  try {
    new Intl.DateTimeFormat('en', { timeZone: value });
    return true;
  } catch {
    return false;
  }
}
