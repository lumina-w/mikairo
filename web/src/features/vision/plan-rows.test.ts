import { describe, expect, it } from 'vitest';
import { byArea, type PlanLine, planRows } from '@/features/vision/plan-rows';
import type { PlanEntry, VisionPlan } from '@/features/vision/plan-summary';
import { example } from '@/mocks/examples';

const base = example<VisionPlan>('getVisionPlan').objectives[0]!;
const calm = { done: 0, total: 1, late: 0 };
const line = (change: Partial<PlanLine['checkpoint']> = {}, rest: Partial<PlanLine> = {}) => ({
  ...base.checkpoints[0]!,
  tasks: calm,
  ...rest,
  checkpoint: { ...base.checkpoints[0]!.checkpoint, ...change },
});
const entry = (
  id: string,
  checkpoints: PlanLine[],
  change: Partial<PlanEntry['objective']> = {},
): PlanEntry => ({
  ...base,
  savings: null,
  checkpoints,
  objective: { ...base.objective, id, ...change },
});
const NONE: ReadonlySet<string> = new Set();

describe('the rows of a quarter (flow 26)', () => {
  it('puts what is late first and what has nothing last', () => {
    const rows = planRows(
      [
        entry('nothing', [], { priority: 'high' }),
        entry('low', [line()], { priority: 'low' }),
        entry('high', [line()], { priority: 'high' }),
        entry('late', [line({}, { tasks: { ...calm, late: 1 } })], { priority: 'low' }),
      ],
      [],
      NONE,
    );
    expect(rows.map((row) => row.entry.objective.id)).toEqual(['late', 'high', 'low', 'nothing']);
    expect(rows.map((row) => row.late)).toEqual([true, false, false, false]);
  });

  it('keeps the months in order and the half-year apart', () => {
    const [row] = planRows(
      [
        entry('a', [
          line({ id: 'half', span: 'half_year' }),
          line({ id: 'march', span: 'month', period_start: '2027-03-01' }),
          line({ id: 'january', span: 'month', period_start: '2027-01-01' }),
        ]),
      ],
      [],
      NONE,
    );
    expect(row?.line).toBeUndefined();
    expect(row?.half?.checkpoint.id).toBe('half');
    expect(row?.months.map(({ checkpoint }) => checkpoint.id)).toEqual(['january', 'march']);
  });

  it('leaves out the one that shows above, and keeps it when the main ones are not read', () => {
    const goal = { id: 'g', title: 'Principal', status: 'active' as const, progress_pct: 10 };
    const entries = [entry('a', [line({}, { goal })])];
    expect(planRows(entries, [], new Set(['g']))).toEqual([]);
    expect(planRows(entries, [], NONE)).toHaveLength(1);
  });

  it('groups by area in the order of the life tree', () => {
    const rows = planRows(
      [entry('a', [line()], { area: 'work' }), entry('b', [line()], { area: 'health' })],
      [],
      NONE,
    );
    expect(byArea(rows, ['health', 'money', 'work']).map(({ area }) => area)).toEqual([
      'health',
      'work',
    ]);
  });
});
