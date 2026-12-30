import { describe, expect, it } from 'vitest';
import {
  addDaysLocal,
  isLocalDate,
  isoWeekday,
  todayIn,
  weekDates,
  weekInfo,
  weekRangeParts,
  weekRuleOf,
  weekStartFor,
  weekdayIndex,
  compareLocalDates,
  formatLocalDate,
  formatInstant,
  hourIn,
  timeIn,
} from '@/shared/lib/dates';

describe('R12 a change of week start day', () => {
  const user = {
    week_start_day: 6,
    week_starts: [
      { day: 0, effective_on: '2026-11-01' },
      { day: 6, effective_on: '2026-11-15' },
    ],
  };

  it('keeps the old day until the change takes effect', () => {
    const rule = weekRuleOf(user);
    // The transition week, from Monday 9 to Saturday 14, is numbered by its last day.
    expect(weekInfo('2026-11-12', rule)).toEqual({
      number: 46,
      start: '2026-11-09',
      end: '2026-11-14',
    });
    expect(weekInfo('2026-11-15', rule)).toEqual({
      number: 47,
      start: '2026-11-15',
      end: '2026-11-21',
    });
    expect(weekInfo('2026-11-05', rule).start).toBe('2026-11-02');
    expect(weekInfo('2026-10-20', rule).start).toBe('2026-10-19');
  });

  it('uses the only day of an account that never changed it', () => {
    expect(weekRuleOf({ week_start_day: 6, week_starts: [] })).toBe(6);
    expect(weekRuleOf(undefined)).toBe(0);
  });
});

describe('R1 local dates', () => {
  it('uses the account timezone for today, not the device', () => {
    const instant = new Date('2026-11-10T03:30:00Z');
    expect(todayIn('America/Bogota', instant)).toBe('2026-11-09');
    expect(todayIn('Europe/Madrid', instant)).toBe('2026-11-10');
    expect(timeIn('America/Bogota', instant)).toBe('22:30');
    expect(hourIn('America/Bogota', instant)).toBe(22);
  });

  it('validates and compares local dates', () => {
    expect(isLocalDate('2026-11-09')).toBe(true);
    expect(isLocalDate('2026-13-40')).toBe(false);
    expect(isLocalDate('09-11-2026')).toBe(false);
    expect(compareLocalDates('2026-11-09', '2026-11-10')).toBe(-1);
    expect(compareLocalDates('2026-11-10', '2026-11-09')).toBe(1);
    expect(compareLocalDates('2026-11-10', '2026-11-10')).toBe(0);
  });

  it('adds days across months and daylight saving changes', () => {
    expect(addDaysLocal('2026-10-31', 1)).toBe('2026-11-01');
    expect(addDaysLocal('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDaysLocal('2026-01-01', -1)).toBe('2025-12-31');
  });
});

describe('R12 week header', () => {
  it('numbers weekdays from Monday = 0', () => {
    expect(weekdayIndex('2026-11-09')).toBe(0);
    expect(weekdayIndex('2026-11-15')).toBe(6);
    expect(isoWeekday('2026-11-15')).toBe(7);
  });

  it('starts the week on the user week start day', () => {
    expect(weekStartFor('2026-11-12', 0)).toBe('2026-11-09');
    expect(weekStartFor('2026-11-12', 6)).toBe('2026-11-08');
    expect(weekStartFor('2026-11-12', 5)).toBe('2026-11-07');
  });

  it('uses the ISO week of the fourth day of the user week', () => {
    expect(weekInfo('2026-11-12', 0)).toEqual({
      number: 46,
      start: '2026-11-09',
      end: '2026-11-15',
    });
    expect(weekInfo('2026-11-08', 6)).toEqual({
      number: 46,
      start: '2026-11-08',
      end: '2026-11-14',
    });
    expect(weekInfo('2026-01-01', 0).number).toBe(1);
  });

  it('lists the seven dates of the week', () => {
    expect(weekDates('2026-11-09')).toHaveLength(7);
    expect(weekDates('2026-11-09').at(-1)).toBe('2026-11-15');
  });

  it('formats the range parts per language', () => {
    expect(weekRangeParts('2026-11-09', '2026-11-15', 'es')).toEqual({ start: '9', end: '15 nov' });
    expect(weekRangeParts('2026-11-09', '2026-11-15', 'en')).toEqual({ start: 'Nov 9', end: '15' });
    expect(weekRangeParts('2026-10-28', '2026-11-03', 'en')).toEqual({
      start: 'Oct 28',
      end: 'Nov 3',
    });
    expect(weekRangeParts('2026-10-28', '2026-11-03', 'es')).toEqual({
      start: '28 oct',
      end: '3 nov',
    });
  });

  it('formats dates and instants', () => {
    expect(formatLocalDate('2026-11-09', 'en', { weekday: 'long' })).toBe('Monday');
    expect(
      formatInstant('2026-11-09T13:00:00Z', 'America/Bogota', 'en', {
        hour: 'numeric',
        hour12: false,
      }),
    ).toBe('08');
  });
});
