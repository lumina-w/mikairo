/** The minimum age of an account (R31). */
export const MINIMUM_AGE = 18;

/** Today's date as `YYYY-MM-DD` in a timezone, the day the server checks the age on. */
export function todayIn(timeZone: string, now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, dateStyle: 'short' }).format(now);
}

/** Whole years from a `YYYY-MM-DD` birth date to a `YYYY-MM-DD` day; null for a malformed date. */
export function ageOn(birthDate: string, today: string): number | null {
  const birth = /^(\d{4})-(\d{2})-(\d{2})$/.exec(birthDate);
  const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(today);
  if (!birth || !day) return null;
  const [, by, bm, bd] = birth.map(Number) as [number, number, number, number];
  const [, ty, tm, td] = day.map(Number) as [number, number, number, number];
  const hadBirthday = tm > bm || (tm === bm && td >= bd);
  return ty - by - (hadBirthday ? 0 : 1);
}

/** The latest birth date that is `MINIMUM_AGE` today; 29 February falls back to the 28th. */
export function latestAdultBirthDate(today: string): string {
  const [year = 0, month = 1, day = 1] = today.split('-').map(Number);
  const target = year - MINIMUM_AGE;
  const leap = (target % 4 === 0 && target % 100 !== 0) || target % 400 === 0;
  const safeDay = month === 2 && day === 29 && !leap ? 28 : day;
  return `${String(target).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(safeDay).padStart(2, '0')}`;
}
