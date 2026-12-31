import type { components } from '@/shared/api/schema.gen';

export type DayStatus = components['schemas']['DayStatus'];

/** How a day of a habit that asks for some times counts in the share of that day (R3). */
export type TimesResult = NonNullable<components['schemas']['TimesResult']>;

/** The `common` translation key that names each day status of the views (R3, R4, R19). */
export const dayStatusLabelKey: Record<DayStatus, string> = {
  target: 'status.goalMet',
  minimum: 'status.minMet',
  logged: 'status.doneToday',
  // Between the minimum and the target: the minimum is met (R3), or the limit kept (R4).
  partial: 'status.minMet',
  failed: 'status.missed',
  protected: 'status.protected',
  pending: 'status.pendingToday',
  not_due: 'status.notApplicable',
  // Nothing logged that day of a habit that asks for some times: it could be done, not due.
  empty: 'status.free',
};
