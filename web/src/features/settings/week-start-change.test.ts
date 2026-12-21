import { describe, expect, it } from 'vitest';
import {
  pendingWeekStart,
  weekStartChange,
  weekStartInForce,
} from '@/features/settings/week-start-change';

// 16-12-2026 is a Wednesday; 0 = Monday ... 6 = Sunday.
describe('weekStartChange (flow 04, decision 3)', () => {
  it('cuts the week the day before the first new start day', () => {
    const change = weekStartChange(0, 5, '2026-12-16');
    expect(change?.transition).toMatchObject({ start: '2026-12-14', end: '2026-12-18' });
    expect(change?.transition.days).toHaveLength(5);
    expect(change?.firstWeek).toMatchObject({ start: '2026-12-19', end: '2026-12-25' });
    expect(change?.firstWeek.days).toHaveLength(7);
  });

  it('starts the new weeks today when today is the new start day', () => {
    const change = weekStartChange(0, 2, '2026-12-16');
    expect(change?.transition).toMatchObject({ start: '2026-12-14', end: '2026-12-15' });
    expect(change?.firstWeek.start).toBe('2026-12-16');
  });

  it('keeps a one-day transition when the new start day is tomorrow', () => {
    const change = weekStartChange(2, 3, '2026-12-16');
    expect(change?.transition.days).toEqual(['2026-12-16']);
    expect(change?.firstWeek.start).toBe('2026-12-17');
  });

  it('changes nothing when the day is the one in force', () => {
    expect(weekStartChange(0, 0, '2026-12-16')).toBeNull();
  });
});

describe('the week start history', () => {
  const history = [
    { day: 0, effective_on: '2026-11-01' },
    { day: 5, effective_on: '2026-12-19' },
  ];

  it('reads the day in force today, not the pending one', () => {
    expect(weekStartInForce(history, '2026-12-16', 6)).toBe(0);
    expect(weekStartInForce(history, '2026-12-19', 6)).toBe(5);
    expect(weekStartInForce([], '2026-12-16', 6)).toBe(6);
  });

  it('finds the change still waiting for its date', () => {
    expect(pendingWeekStart(history, '2026-12-16')).toEqual(history[1]);
    expect(pendingWeekStart(history, '2026-12-19')).toBeNull();
  });
});
