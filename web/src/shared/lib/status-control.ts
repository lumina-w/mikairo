import type { StatusControlStatus, WeekTableMarkProps } from '@mikairo/ui';
import { dayStatusLabelKey, type DayStatus, type TimesResult } from '@/shared/lib/day-status';

/** The library StatusControl of each judged day; `not_due` and `empty` have none. */
const controlStatus: Partial<Record<DayStatus, StatusControlStatus>> = {
  target: 'goal-met',
  minimum: 'min-met',
  partial: 'min-met',
  failed: 'missed',
  protected: 'protected',
  pending: 'pending',
};

export interface DayMark {
  /** The `common` translation key that names the mark. */
  labelKey: string;
  /** Left out for a day with no control, drawn with `type` instead. */
  status?: StatusControlStatus;
  /** Still to come, not applying to the habit, or free in one that asks for some times. */
  type?: WeekTableMarkProps['type'];
}

/**
 * How a day of a habit is shown. The API answers `pending` for every open day: one to come is only
 * scheduled, and today with something logged under the minimum is in progress. A day of a habit
 * that asks for some times follows its `times_result`: logged under the minimum is never met (R3).
 */
export function dayMark(
  day: {
    date: string;
    status: DayStatus;
    total_value: number;
    times_result?: TimesResult | null | undefined;
  },
  today: string,
): DayMark {
  const logged = day.status === 'logged' || day.total_value > 0;
  if (day.times_result === 'missed' && !logged)
    return { labelKey: dayStatusLabelKey.failed, status: 'missed' };
  // Under the minimum, or on a day the habit does not count.
  if (day.times_result === 'missed' || (day.status === 'logged' && !day.times_result))
    return { labelKey: 'status.loggedNotCounted', status: 'in-progress' };
  // One of its times, or a past day of a habit to quit with nothing logged, which kept its limit (R4).
  if (day.times_result === 'met') return { labelKey: dayStatusLabelKey.minimum, status: 'min-met' };
  if (day.status === 'pending' || day.times_result === 'open') {
    if (logged && day.date <= today)
      return { labelKey: 'status.inProgress', status: 'in-progress' };
    return day.date > today
      ? { labelKey: 'status.scheduled', type: 'scheduled' }
      : { labelKey: dayStatusLabelKey.pending, status: 'pending' };
  }
  const labelKey = dayStatusLabelKey[day.status];
  const status = controlStatus[day.status];
  return status
    ? { labelKey, status }
    : { labelKey, type: day.status === 'empty' ? 'free' : 'unscheduled' };
}
