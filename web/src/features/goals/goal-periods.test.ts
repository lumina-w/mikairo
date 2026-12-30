import { describe, expect, it } from 'vitest';
import {
  creatablePeriods,
  periodEndOf,
  periodStartOf,
  shiftPeriod,
} from '@/features/goals/goal-periods';

describe('goal periods (flow 13)', () => {
  it('starts a week on the user week start day', () => {
    // 23-12-2026 is a Wednesday.
    expect(periodStartOf('weekly', '2026-12-23', 0)).toBe('2026-12-21');
    expect(periodStartOf('weekly', '2026-12-23', 6)).toBe('2026-12-20');
  });

  it('starts months and quarters on their first day', () => {
    expect(periodStartOf('monthly', '2026-12-23', 0)).toBe('2026-12-01');
    expect(periodStartOf('quarterly', '2026-12-23', 0)).toBe('2026-10-01');
    expect(periodStartOf('quarterly', '2026-03-31', 0)).toBe('2026-01-01');
  });

  it('moves across years and ends each period on its last day', () => {
    expect(shiftPeriod('monthly', '2026-12-01', 1)).toBe('2027-01-01');
    expect(shiftPeriod('quarterly', '2026-10-01', -1)).toBe('2026-07-01');
    expect(shiftPeriod('weekly', '2026-12-28', 1)).toBe('2027-01-04');
    expect(periodEndOf('monthly', '2027-02-01')).toBe('2027-02-28');
    expect(periodEndOf('quarterly', '2026-10-01')).toBe('2026-12-31');
    expect(periodEndOf('weekly', '2026-12-21')).toBe('2026-12-27');
  });

  it('cuts the week in progress when the start day changes (R12)', () => {
    // Mondays until Saturday 26-12-2026, then weeks start on Sunday.
    const rule = [
      { day: 0, effective_on: '2026-11-01' },
      { day: 6, effective_on: '2026-12-27' },
    ];
    expect(creatablePeriods('weekly', '2026-12-23', rule)).toEqual(['2026-12-21', '2026-12-27']);
    expect(periodEndOf('weekly', '2026-12-21', rule)).toBe('2026-12-26');
    expect(shiftPeriod('weekly', '2026-12-27', -1, rule)).toBe('2026-12-21');
    expect(shiftPeriod('weekly', '2026-12-27', 1, rule)).toBe('2027-01-03');
  });

  it('offers the current and the next period only', () => {
    expect(creatablePeriods('monthly', '2026-12-23', 0)).toEqual(['2026-12-01', '2027-01-01']);
    expect(creatablePeriods('weekly', '2026-12-23', 0)).toEqual(['2026-12-21', '2026-12-28']);
  });
});
