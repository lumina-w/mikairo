import { describe, expect, it } from 'vitest';
import { example } from '@/mocks/examples';
import type { ReportHabit } from '@/features/reports/r29-group';
import {
  branchesByArea,
  branchesOf,
  closedUpTo,
  goalsNewestFirst,
  goalsOf,
  habitAreas,
  heatLevel,
  heatmapOf,
  offeredFilters,
  offeredValues,
  periodSteps,
  pointsBetween,
  reportBefore,
  valuesOf,
} from '@/features/reports/report-view';
import type { components } from '@/shared/api/schema.gen';

const report = example<components['schemas']['Report']>('getReport');
const base = report.payload.habits[0] as ReportHabit;

function line(overrides: Partial<ReportHabit>): ReportHabit {
  return { ...base, ...overrides };
}

describe('report view', () => {
  it('maps the share of met day occurrences to heatmap levels like the server', () => {
    expect([heatLevel(0, 0), heatLevel(0, 4), heatLevel(1, 4)]).toEqual([0, 0, 1]);
    expect([heatLevel(1, 2), heatLevel(3, 4), heatLevel(9, 10)]).toEqual([2, 3, 4]);
    // From the whole percentage: 89.47 % is 89 and 89.66 % is 90.
    expect([heatLevel(17, 19), heatLevel(26, 29)]).toEqual([3, 4]);
  });

  it('keeps the stored heatmap and branches without filters and pools them with filters', () => {
    const lines = [
      line({
        habit: 'a',
        polarity: 'build',
        days: [
          { date: '2026-11-02', state: 'minimum', protected: false },
          { date: '2026-11-03', state: 'failed', protected: false },
        ],
      }),
      line({
        habit: 'b',
        polarity: 'quit',
        days: [{ date: '2026-11-02', state: 'target', protected: false }],
      }),
    ];
    const stored = [
      { date: '2026-11-02', due: 9, met: 9, level: 4 },
      { date: '2026-11-03', due: 9, met: 0, level: 0 },
    ];
    expect(heatmapOf(stored, lines, {})).toEqual(stored);
    // A report stored before the levels of 31-12-2026 shows the ones of today.
    expect(heatmapOf([{ date: '2026-11-02', due: 2, met: 1, level: 3 }], lines, {})).toEqual([
      { date: '2026-11-02', due: 2, met: 1, level: 2 },
    ]);
    // The body passes the lines of the filtered view, never the whole payload.
    expect(heatmapOf(stored, [lines[0]!], { polarity: ['build'] })).toEqual([
      { date: '2026-11-02', due: 1, met: 1, level: 4 },
      { date: '2026-11-03', due: 1, met: 0, level: 0 },
    ]);

    const groups = report.payload.groups.concat([
      { ...report.payload.groups[0]!, kind: 'area', key: base.area },
    ]);
    expect(branchesOf(groups, lines, {}).map((branch) => branch.kind)).toEqual(['area']);
    const pooled = branchesOf(groups, [lines[1]!], { polarity: ['quit'] });
    expect(pooled).toHaveLength(1);
    expect(pooled[0]?.habits).toBe(1);
  });

  it('narrows goals by branch and goal, sub-goals following their parent', () => {
    const goal = {
      goal: 'g',
      title: 'Goal',
      horizon: 'monthly' as const,
      period_start: '2026-11-01',
      period_end: '2026-11-30',
      subgoal_of: null,
      area: 'health',
      category: null,
      status: 'active' as const,
      progress_pct: 40,
      expected_pct: 50,
    };
    const sub = { ...goal, goal: 's', subgoal_of: 'g', category: 'health.physical' };
    expect(goalsOf([goal, sub], { goal: ['g'] })).toEqual([goal, sub]);
    expect(goalsOf([goal, sub], { area: ['work'] })).toEqual([]);
    expect(goalsOf([goal, sub], { category: ['health.physical'] })).toEqual([sub]);
  });

  it('orders goals from the last to end, the longest first when they end together', () => {
    const goal = (
      id: string,
      horizon: 'monthly' | 'quarterly' | 'weekly',
      period_end: string,
    ): components['schemas']['ReportGoal'] => ({
      goal: id,
      title: id,
      horizon,
      period_start: '2026-10-01',
      period_end,
      subgoal_of: null,
      area: 'health',
      category: null,
      status: 'active',
      progress_pct: 40,
      expected_pct: 50,
    });
    const goals = [
      goal('october', 'monthly', '2026-10-31'),
      goal('december', 'monthly', '2026-12-31'),
      goal('quarter', 'quarterly', '2026-12-31'),
      goal('week', 'weekly', '2026-12-06'),
    ];
    expect(goalsNewestFirst(goals).map((item) => item.goal)).toEqual([
      'quarter',
      'december',
      'week',
      'october',
    ]);
  });

  it('lists distinct filter values and walks periods oldest first with the open one last', () => {
    expect(
      valuesOf([line({ label: 'x' }), line({ label: null }), line({ label: 'x' })], 'label'),
    ).toEqual(['x']);
    expect(
      periodSteps([
        { period_start: '2026-11-09', read_at: null },
        { period_start: '2026-11-02', read_at: '2026-11-10T00:00:00Z' },
      ]),
    ).toEqual([
      { periodStart: '2026-11-02', unread: false },
      { periodStart: '2026-11-09', unread: true },
      { periodStart: 'current', unread: false },
    ]);
  });

  it('offers the categories of the chosen areas and drops what the report does not have', () => {
    const lines = [
      line({ area: 'health', category: 'health.sleep', subcategory: 's1', goal: null }),
      line({ area: 'work', category: 'work.focus', subcategory: 's2', goal: 'g' }),
    ];
    expect(offeredValues(lines, {}).category).toEqual([]);
    expect(offeredValues(lines, { area: ['work'] }).category).toEqual(['work.focus']);
    expect(
      offeredFilters(lines, {
        polarity: ['build'],
        area: ['health'],
        category: ['work.focus'],
        subcategory: ['s2'],
        goal: ['other'],
      }),
    ).toEqual({
      polarity: ['build'],
      area: ['health'],
      category: [],
      subcategory: [],
      goal: [],
    });
  });

  it('groups habits by area and category and branches by area, in tree order', () => {
    const group = report.payload.groups[0]!;
    const groups = [
      { ...group, kind: 'area' as const, key: 'health' },
      { ...group, kind: 'category' as const, key: 'health.sleep' },
      { ...group, kind: 'area' as const, key: 'work' },
    ];
    const work = line({ habit: 'w', area: 'work', category: 'work.focus' });
    const sleep = line({ habit: 's', area: 'health', category: 'health.sleep' });
    expect(habitAreas(groups, [work, sleep])).toEqual([
      {
        area: 'health',
        habits: [sleep],
        categories: [{ category: 'health.sleep', habits: [sleep] }],
      },
      { area: 'work', habits: [work], categories: [{ category: 'work.focus', habits: [work] }] },
    ]);
    expect(
      branchesByArea(branchesOf(groups, [], {})).map((area) => area.map(({ key }) => key)),
    ).toEqual([['health', 'health.sleep'], ['work']]);
  });

  it('draws the last closed reports up to the open one, without those that had nothing due', () => {
    const [item] = example<{ results: components['schemas']['ReportListItem'][] }>(
      'listReports',
    ).results;
    const at = (period_start: string, compliance_pct: number | null) => ({
      ...item!,
      period_start,
      summary: { ...item!.summary, compliance_pct },
    });
    const reports = [
      at('2026-11-23', 90),
      at('2026-11-16', null),
      at('2026-11-09', 70),
      at('2026-11-02', 60),
    ];
    expect(closedUpTo(reports, null, 2)).toEqual([
      { start: '2026-11-09', compliance: 70 },
      { start: '2026-11-23', compliance: 90 },
    ]);
    expect(closedUpTo(reports, '2026-11-16', 12).map(({ start }) => start)).toEqual([
      '2026-11-02',
      '2026-11-09',
    ]);
    expect(pointsBetween(82.6, 90.2)).toBe(7);
  });

  it('compares a closed report with the stored one before it, and an open one with none', () => {
    const reports = ['2026-11-16', '2026-11-02', '2026-11-09'].map((start) => ({
      period_start: start,
    }));
    const closed = { in_progress: false, period_start: '2026-11-16' };
    expect(reportBefore(closed, reports)).toBe('2026-11-09');
    expect(reportBefore({ ...closed, in_progress: true }, reports)).toBeUndefined();
    expect(reportBefore({ ...closed, period_start: '2026-11-02' }, reports)).toBeUndefined();
  });
});
