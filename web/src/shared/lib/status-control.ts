import type { StatusControlStatus } from '@mikairo/ui';
import { dayStatusLabelKey, type DayStatus } from '@/shared/lib/day-status';

/** The library StatusControl of each judged day; `not_due` and `empty` have none. */
const controlStatus: Partial<Record<DayStatus, StatusControlStatus>> = {
  target: 'goal-met',
  minimum: 'min-met',
  logged: 'min-met',
  partial: 'min-met',
  failed: 'missed',
  protected: 'protected',
  pending: 'pending',
};

export interface DayMark {
  /** The `common` translation key that names the mark. */
  labelKey: string;
  /** Left out for a day with no control: not scheduled, or `scheduled` and still to come. */
  status?: StatusControlStatus;
  /** A scheduled day still to come, or one of a habit counted by period with nothing logged. */
  scheduled: boolean;
}

/**
 * How a day of a habit is shown. The API answers `pending` for every open day: one to come is only
 * scheduled, and today with something logged under the minimum is in progress.
 */
export function dayMark(
  day: { date: string; status: DayStatus; total_value: number },
  today: string,
): DayMark {
  if (day.status === 'pending' && day.date > today)
    return { labelKey: dayStatusLabelKey.empty, scheduled: true };
  if (day.status === 'pending' && day.total_value > 0)
    return { labelKey: 'status.inProgress', status: 'in-progress', scheduled: false };
  return {
    labelKey: dayStatusLabelKey[day.status],
    status: controlStatus[day.status],
    scheduled: day.status === 'empty',
  };
}
