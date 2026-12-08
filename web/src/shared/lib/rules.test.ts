import { describe, expect, it } from 'vitest';
import {
  r3DayStatus,
  r3LocalProgress,
  r3PeriodBounds,
  r3PeriodValue,
  r4DayStatus,
  r9NextMilestone,
  stepFor,
  type ProgressLog,
} from '@/shared/lib/rules';

const log = (local_date: string, patch: Partial<ProgressLog> = {}): ProgressLog => ({
  local_date,
  value: null,
  checkin_index: null,
  negative_status: null,
  is_deleted: false,
  ...patch,
});

describe('rule mirror', () => {
  it('R3 water example: 0.5 + 0.7 + 0.4 = 1.6 L meets the minimum, not the target', () => {
    const value = r3PeriodValue([0.5, 0.7, 0.4]);
    expect(value).toBe(1.6);
    expect(r3DayStatus(value, 1.5, 2)).toBe('min-met');
    expect(r3DayStatus(2, 1.5, 2)).toBe('goal-met');
    expect(r3DayStatus(0.2, 1.5, 2)).toBe('in-progress');
    expect(r3DayStatus(0, 1.5, 2)).toBe('pending');
  });

  it('R4 clean days and relapses', () => {
    expect(r4DayStatus('clean')).toBe('min-met');
    expect(r4DayStatus('relapse')).toBe('missed');
    expect(r4DayStatus(null)).toBe('pending');
  });

  it('R9 next milestone and stepper steps', () => {
    expect(r9NextMilestone(0)).toBe(7);
    expect(r9NextMilestone(14)).toBe(30);
    expect(r9NextMilestone(400)).toBeNull();
    expect([
      stepFor('liters'),
      stepFor('minutes'),
      stepFor('milliliters'),
      stepFor('times'),
    ]).toEqual([0.25, 5, 250, 1]);
  });

  it('R3 and R12: the period of a date by frequency and week start day', () => {
    expect(r3PeriodBounds('daily', '2026-11-10', 0)).toEqual({
      start: '2026-11-10',
      end: '2026-11-10',
    });
    // 10-11-2026 is a Tuesday: a Monday week starts on the 9th, a Sunday week on the 8th.
    expect(r3PeriodBounds('weekly', '2026-11-10', 0)).toEqual({
      start: '2026-11-09',
      end: '2026-11-15',
    });
    expect(r3PeriodBounds('weekly', '2026-11-10', 6).start).toBe('2026-11-08');
    expect(r3PeriodBounds('monthly', '2026-11-10', 0)).toEqual({
      start: '2026-11-01',
      end: '2026-11-30',
    });
    expect(r3PeriodBounds('monthly', '2026-12-31', 0).end).toBe('2026-12-31');
    expect(r3PeriodBounds('monthly', '2028-02-03', 0).end).toBe('2028-02-29');
  });

  it('R3 local progress: sums the live logs of the day, ignores deleted and other days', () => {
    const water = {
      kind: 'positive' as const,
      minimum: 1.5,
      target: 2,
      frequency: 'daily' as const,
      times_per_period: null,
    };
    const progress = r3LocalProgress(
      water,
      [
        log('2026-11-10', { value: 0.5 }),
        log('2026-11-10', { value: 0.7 }),
        log('2026-11-10', { value: 0.4 }),
        log('2026-11-10', { value: 3, is_deleted: true }),
        log('2026-11-09', { value: 2 }),
      ],
      '2026-11-10',
      0,
    );
    expect(progress.dayValue).toBe(1.6);
    expect(progress.periodValue).toBe(1.6);
    expect(progress.metMinimum).toBe(true);
    expect(progress.metTarget).toBe(false);
  });

  it('R3 run example: three qualifying days of four meet a times_per_period habit', () => {
    const run = {
      kind: 'positive' as const,
      minimum: 20,
      target: 30,
      frequency: 'weekly' as const,
      times_per_period: 3,
    };
    const logs = [
      log('2026-11-09', { value: 25 }),
      log('2026-11-10', { value: 15 }),
      log('2026-11-11', { value: 30 }),
      log('2026-11-12', { value: 40 }),
      log('2026-11-16', { value: 60 }),
    ];
    const progress = r3LocalProgress(run, logs, '2026-11-12', 0);
    expect(progress.periodStart).toBe('2026-11-09');
    expect(progress.qualifyingDays).toBe(3);
    expect(progress.metMinimum).toBe(true);
    expect(progress.metTarget).toBe(false);
    expect(progress.dayValue).toBe(40);
    // A log of 0 never meets.
    const zero = r3LocalProgress(
      { ...run, minimum: null },
      [log('2026-11-09', { value: 0 })],
      '2026-11-09',
      0,
    );
    expect(zero.qualifyingDays).toBe(0);
  });

  it('R3 check-ins: the day counts each check-in slot once', () => {
    const progress = r3LocalProgress(
      { kind: 'positive', minimum: 3, target: null, frequency: 'daily', times_per_period: null },
      [
        log('2026-11-10', { value: 1, checkin_index: 3 }),
        log('2026-11-10', { value: 1, checkin_index: 1 }),
      ],
      '2026-11-10',
      0,
    );
    expect(progress.checkinsDone).toEqual([1, 3]);
    expect(progress.metMinimum).toBe(false);
  });

  it('R4 local progress: the day status and a period met while no day relapsed', () => {
    const quit = {
      kind: 'negative' as const,
      minimum: null,
      target: null,
      frequency: 'weekly' as const,
      times_per_period: null,
    };
    const clean = r3LocalProgress(
      quit,
      [log('2026-11-10', { negative_status: 'clean' })],
      '2026-11-10',
      0,
    );
    expect(clean.negativeStatus).toBe('clean');
    expect(clean.metMinimum).toBe(true);
    expect(clean.qualifyingDays).toBe(1);
    const relapsed = r3LocalProgress(
      quit,
      [
        log('2026-11-09', { negative_status: 'relapse' }),
        log('2026-11-10', { negative_status: 'clean' }),
      ],
      '2026-11-10',
      0,
    );
    expect(relapsed.metMinimum).toBe(false);
    expect(relapsed.periodValue).toBe(1);
    expect(r3LocalProgress(quit, [], '2026-11-10', 0).negativeStatus).toBeNull();
  });
});
