import { describe, expect, it } from 'vitest';
import { matchesBoard } from '@/features/vision/filter-matches';
import type { Vision } from '@/features/vision/use-vision';
import { metOf, paceOf, yearExpected, yearProgress } from '@/features/vision/vision-pace';
import { example } from '@/mocks/examples';

const guitar = example<Vision>('getVision').objectives[0]!;
const row = {
  ...guitar,
  started_on: '2027-01-01',
  deadline: '2027-12-31',
  status: 'active' as const,
};

describe('the pace of an objective (R32, flow 28)', () => {
  it('is behind only when more than 10 points under', () => {
    // 73 of 365 days gone: 20 % expected.
    expect(paceOf({ ...row, progress_pct: 10 }, false, '2027-03-15')).toEqual({
      expected_pct: 20,
      pace: 'on_pace',
    });
    expect(paceOf({ ...row, progress_pct: 9.99 }, false, '2027-03-15').pace).toBe('behind');
  });

  it('counts from the day it was started', () => {
    const later = { ...row, started_on: '2027-07-01', progress_pct: 0 };
    expect(paceOf(later, false, '2027-07-01')).toEqual({ expected_pct: 0, pace: 'on_pace' });
  });

  it('has no pace while planned, once achieved, or for an achievement without tasks', () => {
    const at = '2027-06-01';
    expect(paceOf({ ...row, status: 'planned' }, true, at)).toEqual({
      expected_pct: 0,
      pace: null,
    });
    expect(paceOf({ ...row, status: 'achieved' }, true, at)).toEqual({
      expected_pct: 100,
      pace: null,
    });
    expect(paceOf({ ...row, type: 'achievement' }, false, at).pace).toBeNull();
    expect(paceOf({ ...row, type: 'achievement', progress_pct: 0 }, true, at).pace).toBe('behind');
  });
});

describe('the year', () => {
  it('is met at its target, up or down, or with every task done', () => {
    const none = { all: 0, done: 0 };
    const up = { direction: 'up' as const, target: 12 };
    const down = { direction: 'down' as const, target: 80 };
    expect(metOf({ ...up, current_value: 11 }, none)).toBe(false);
    expect(metOf({ ...up, current_value: 12 }, none)).toBe(true);
    expect(metOf({ ...down, current_value: 81 }, none)).toBe(false);
    expect(metOf({ ...down, current_value: 80 }, none)).toBe(true);
    const achievement = { current_value: null, direction: null, target: null };
    expect(metOf(achievement, none)).toBeNull();
    expect(metOf(achievement, { all: 2, done: 1 })).toBe(false);
    expect(metOf(achievement, { all: 2, done: 2 })).toBe(true);
  });

  it('averages only what is in progress or achieved', () => {
    const rows = [
      { status: 'active' as const, progress_pct: 20, expected_pct: 40 },
      { status: 'achieved' as const, progress_pct: 100, expected_pct: 100 },
      { status: 'planned' as const, progress_pct: 0, expected_pct: 0 },
      { status: 'dropped' as const, progress_pct: 80, expected_pct: 90 },
    ];
    expect(yearProgress(rows)).toBe(60);
    expect(yearExpected(rows)).toBe(70);
  });

  it('has no pace when nothing has started', () => {
    expect(yearProgress([])).toBe(0);
    expect(yearExpected([{ status: 'planned', expected_pct: 0 }])).toBeNull();
  });
});

it('shows on the board how each objective is going, the dropped ones only when chosen', () => {
  const rows = [
    { id: 'fine', status: 'active', pace: 'on_pace' },
    { id: 'late', status: 'active', pace: 'behind' },
    { id: 'wish', status: 'planned', pace: null },
    { id: 'gone', status: 'dropped', pace: null },
  ].map((item) => ({ ...item, area: 'health', type: 'physical', checkpoints: [] }));
  const shown = (pace: string[]) =>
    rows
      .filter((item) => matchesBoard(item as never, { pace }, new Set(['late', 'wish'])))
      .map(({ id }) => id);
  expect(shown([])).toEqual(['fine', 'late', 'wish']);
  expect(shown(['on_pace'])).toEqual(['fine']);
  expect(shown(['pending'])).toEqual(['late', 'wish']);
  expect(shown(['dropped'])).toEqual(['gone']);
  expect(shown(['on_pace', 'dropped'])).toEqual(['fine', 'gone']);
});
