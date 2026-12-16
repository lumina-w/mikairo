import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { r3LocalProgress, r3PeriodBounds, type ProgressHabit } from '@/shared/lib/rules';
import type { LocalDate, WeekStartDay } from '@/shared/lib/dates';

/** Shared R3 and R4 cases, also run by api/tracking/tests/test_rule_fixtures.py. */
interface FixtureCase {
  name: string;
  habit: ProgressHabit;
  week_start_day: WeekStartDay;
  period: { start: LocalDate; end: LocalDate };
  logs: {
    local_date: LocalDate;
    value: number | null;
    negative_status: 'clean' | 'relapse' | null;
  }[];
  expected: {
    period_value: number;
    met_minimum: boolean;
    met_target: boolean;
    qualifying_days?: number;
  };
}

const { cases } = JSON.parse(
  readFileSync(
    resolve(__dirname, '../../../../api/docs/quality/fixtures/period-evaluation.json'),
    'utf8',
  ),
) as { cases: FixtureCase[] };

describe('rule mirror against the shared fixtures (R3, R4)', () => {
  it.each(cases.map((c) => [c.name, c] as const))('%s', (_name, c) => {
    expect(r3PeriodBounds(c.habit.frequency, c.period.start, c.week_start_day)).toEqual(c.period);
    const logs = c.logs.map((log) => ({ ...log, checkin_index: null, is_deleted: false }));
    const progress = r3LocalProgress(c.habit, logs, c.period.end, c.week_start_day);
    expect(progress.periodValue).toBe(c.expected.period_value);
    expect(progress.metMinimum).toBe(c.expected.met_minimum);
    expect(progress.metTarget).toBe(c.expected.met_target);
    if (c.expected.qualifying_days !== undefined)
      expect(progress.qualifyingDays).toBe(c.expected.qualifying_days);
  });
});
