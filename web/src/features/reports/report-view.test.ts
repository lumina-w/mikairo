import { describe, expect, it } from 'vitest';
import { example } from '@/mocks/examples';
import type { ReportHabit } from '@/features/reports/r29-group';
import {
  branchesOf,
  goalsOf,
  heatLevel,
  heatmapOf,
  periodSteps,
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
    expect([heatLevel(0, 0), heatLevel(0, 4), heatLevel(1, 5), heatLevel(1, 4)]).toEqual([
      0, 0, 1, 2,
    ]);
    expect([heatLevel(3, 4), heatLevel(4, 4)]).toEqual([3, 4]);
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
});
