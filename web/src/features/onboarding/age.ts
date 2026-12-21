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
