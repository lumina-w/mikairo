import { describe, expect, it } from 'vitest';
import { dayMark } from '@/shared/lib/status-control';

const TODAY = '2026-12-28';
const timesMark = (
  status: 'logged' | 'empty',
  times_result: 'met' | 'missed' | 'open' | null,
  date = TODAY,
) =>
  dayMark(
    { date, status, total_value: status === 'logged' ? 5 : 0, times_result },
    TODAY,
    'positive',
  );
const mark = (
  status: Parameters<typeof dayMark>[0]['status'],
  total_value = 0,
  date = TODAY,
  kind: Parameters<typeof dayMark>[2] = 'positive',
) => dayMark({ date, status, total_value }, TODAY, kind);

describe('dayMark', () => {
  it('shows a day between the minimum and the target as met (R3)', () => {
    expect(mark('partial', 15)).toMatchObject({ status: 'min-met', labelKey: 'status.minMet' });
  });

  it('shows today as in progress once something is logged under the minimum', () => {
    expect(mark('pending', 5)).toMatchObject({
      status: 'in-progress',
      labelKey: 'status.inProgress',
    });
    expect(mark('pending')).toMatchObject({ status: 'pending', labelKey: 'status.pendingToday' });
  });

  it('shows a day to come as scheduled, never as pending today', () => {
    const next = mark('pending', 0, '2026-12-29');
    expect(next).toEqual({ labelKey: 'status.scheduled', type: 'scheduled' });
  });

  it('tells a failed day of a habit to build from one over the limit of a habit to quit (R4)', () => {
    expect(mark('failed', 0, '2026-12-27')).toEqual({
      labelKey: 'status.missed',
      status: 'missed',
    });
    expect(mark('failed', 45, '2026-12-27', 'negative')).toEqual({
      labelKey: 'status.missed',
      status: 'over-limit',
    });
  });

  it('tells a day that does not apply from a free one of an X times habit', () => {
    expect(mark('not_due')).toEqual({ labelKey: 'status.notApplicable', type: 'unscheduled' });
    expect(mark('empty')).toEqual({ labelKey: 'status.free', type: 'free' });
  });

  it('checks a logged day of an X times habit only when it reaches the minimum (R3)', () => {
    expect(timesMark('logged', 'met')).toEqual({ labelKey: 'status.minMet', status: 'min-met' });
    expect(timesMark('logged', 'missed', '2026-12-27')).toEqual({
      labelKey: 'status.loggedNotCounted',
      status: 'in-progress',
    });
    expect(timesMark('logged', 'open')).toEqual({
      labelKey: 'status.inProgress',
      status: 'in-progress',
    });
  });

  it('marks a day over the limit of a habit to quit by times as over the limit (R4)', () => {
    const quit = (times_result: 'missed' | null) =>
      dayMark(
        { date: '2026-12-27', status: 'logged', total_value: 45, times_result },
        TODAY,
        'negative',
      );
    expect(quit('missed')).toEqual({ labelKey: 'status.missed', status: 'over-limit' });
    expect(quit(null)).toEqual({ labelKey: 'status.loggedNotCounted', status: 'in-progress' });
  });

  it('keeps a quiet past day of a habit to quit as met, with the normal label (R4)', () => {
    expect(timesMark('empty', 'met', '2026-12-27')).toEqual({
      labelKey: 'status.minMet',
      status: 'min-met',
    });
  });

  it('says that a log on a day that does not count is there and does not count', () => {
    expect(timesMark('logged', null)).toEqual({
      labelKey: 'status.loggedNotCounted',
      status: 'in-progress',
    });
  });

  it('shows a day such a habit needed as missed, pending or scheduled, and else as free', () => {
    expect(timesMark('empty', 'missed', '2026-12-27')).toEqual({
      labelKey: 'status.missed',
      status: 'missed',
    });
    expect(timesMark('empty', 'open')).toEqual({
      labelKey: 'status.pendingToday',
      status: 'pending',
    });
    expect(timesMark('empty', 'open', '2026-12-29')).toEqual({
      labelKey: 'status.scheduled',
      type: 'scheduled',
    });
    expect(timesMark('empty', null)).toEqual({ labelKey: 'status.free', type: 'free' });
  });
});
