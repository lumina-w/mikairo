import { describe, expect, it } from 'vitest';
import { example } from '@/mocks/examples';
import type { components } from '@/shared/api/schema.gen';
import {
  filtered,
  groupOf,
  matches,
  pooledState,
  requiredFor,
  type ReportHabit,
} from '@/features/reports/r29-group';

const report = example<components['schemas']['Report']>('getReport');

function line(overrides: Partial<ReportHabit>): ReportHabit {
  return { ...(report.payload.habits[0] as ReportHabit), ...overrides };
}

describe('R29 group result', () => {
  it('needs 90% of the due occurrences, rounded up, like the server', () => {
    expect([0, 1, 10, 14, 31, 90].map(requiredFor)).toEqual([0, 1, 9, 13, 28, 81]);
  });

  it('approves a pooled group while one habit failed (R29)', () => {
    const lines = [
      line({ habit: 'a', due: 7, met: 6, at_target: 0, compliance_pct: 85.71, result: 'failed' }),
      line({
        habit: 'b',
        due: 7,
        met: 7,
        at_target: 7,
        compliance_pct: 100,
        result: 'approved_target',
      }),
    ];
    const group = groupOf(lines);
    expect(group).toMatchObject({
      result: 'approved',
      due: 14,
      met: 13,
      required: 13,
      compliance_pct: 92.86,
      average_pct: 92.86,
      habits: 2,
      habits_approved: 1,
    });
  });

  it('matches the stored summary of the contract example', () => {
    const summary = report.payload.summary;
    const group = groupOf(report.payload.habits);
    expect(group.due).toBeLessThanOrEqual(summary.due);
    expect(pooledState(summary.due, summary.met, summary.at_target)).toBe(summary.result);
  });

  it('approves at target when the target occurrences reach 90%', () => {
    expect(pooledState(10, 10, 9)).toBe('approved_target');
    expect(pooledState(10, 9, 8)).toBe('approved');
    expect(pooledState(10, 8, 8)).toBe('failed');
    expect(pooledState(0, 0, 0)).toBeNull();
  });

  it('leaves a habit not evaluated out of the pooling (decision 2)', () => {
    const group = groupOf([
      line({
        habit: 'a',
        due: 4,
        met: 4,
        at_target: 4,
        compliance_pct: 100,
        result: 'approved_target',
      }),
      line({
        habit: 'q',
        due: 0,
        met: 0,
        at_target: 0,
        compliance_pct: null,
        result: 'not_evaluated',
      }),
    ]);
    expect(group).toMatchObject({
      habits: 1,
      habits_not_evaluated: 1,
      due: 4,
      result: 'approved_target',
    });
  });

  it('filters by any dimension and pools the rest on the device (decision 3)', () => {
    const lines = [
      line({ habit: 'a', polarity: 'build', area: 'health', result: 'failed' }),
      line({ habit: 'b', polarity: 'quit', area: 'health', result: 'approved_target' }),
      line({ habit: 'c', polarity: 'build', area: 'work', result: 'approved' }),
    ];
    expect(matches(lines[1] as ReportHabit, { result: ['approved'] })).toBe(true);
    const { habits } = filtered(
      { summary: report.payload.summary, habits: lines },
      { polarity: ['build'], area: ['health', 'work'] },
    );
    expect(habits.map((item) => item.habit)).toEqual(['a', 'c']);
    expect(filtered({ summary: report.payload.summary, habits: lines }, {}).summary).toBe(
      report.payload.summary,
    );
  });
});
