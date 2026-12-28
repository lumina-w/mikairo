import { describe, expect, it } from 'vitest';
import { dayMark } from '@/shared/lib/status-control';

const TODAY = '2026-12-28';
const mark = (status: Parameters<typeof dayMark>[0]['status'], total_value = 0, date = TODAY) =>
  dayMark({ date, status, total_value }, TODAY);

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
    expect(next).toEqual({ labelKey: 'status.scheduled', scheduled: true });
  });

  it('has no control for a day off or an empty day', () => {
    expect(mark('not_due')).toMatchObject({ status: undefined, scheduled: false });
    expect(mark('empty')).toMatchObject({ status: undefined, scheduled: true });
  });
});
