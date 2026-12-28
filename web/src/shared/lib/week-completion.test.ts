import { describe, expect, it } from 'vitest';
import {
  dayCompletion,
  weekCompletion,
  type DayStatus,
  type Week,
} from '@/shared/lib/week-completion';

const DAYS = ['2026-11-16', '2026-11-17', '2026-11-18'];

function row(statuses: DayStatus[]): Week['habits'][number] {
  return {
    habit: { id: crypto.randomUUID() },
    cells: statuses.map((status, index) => ({
      date: DAYS[index] ?? '',
      status,
      total_value: 0,
      logs_count: 0,
    })),
    counters: { due_days: 0, met_days: 0, total_value: 0, met_minimum: false, met_target: false },
  } as Week['habits'][number];
}

function week(...rows: DayStatus[][]): Week {
  return { days: DAYS, habits: rows.map(row), report_available: false } as unknown as Week;
}

describe('week completion (week footer and Today strip)', () => {
  it('counts minimum, partial, target and protected days as met among the evaluated ones', () => {
    const data = week(
      ['minimum', 'failed', 'not_due'],
      ['target', 'partial', 'pending'],
      ['protected', 'failed', 'empty'],
    );
    expect(dayCompletion(data, 0)).toBe(1);
    expect(dayCompletion(data, 1)).toBe(1 / 3);
    expect(weekCompletion(data)).toBe(4 / 6);
  });

  it('leaves days that are not due, pending, logged or empty out of the share', () => {
    const data = week(['minimum', 'logged'], ['failed', 'not_due']);
    expect(dayCompletion(data, 0)).toBe(0.5);
    expect(dayCompletion(data, 1)).toBeNull();
    expect(weekCompletion(data)).toBe(0.5);
  });

  it('is null when nothing was due yet, including days a habit has no cell for', () => {
    const data = week(['pending', 'empty'], ['not_due']);
    expect(dayCompletion(data, 1)).toBeNull();
    expect(dayCompletion(data, 2)).toBeNull();
    expect(weekCompletion(data)).toBeNull();
    expect(weekCompletion(week())).toBeNull();
  });
});
