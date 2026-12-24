import type { StatusControlStatus } from '@mikairo/ui';
import type { DayStatus } from '@/shared/lib/week-completion';

/** The library StatusControl of each judged day; `not_due` and `empty` have none. */
export const controlStatus: Partial<Record<DayStatus, StatusControlStatus>> = {
  target: 'goal-met',
  minimum: 'min-met',
  logged: 'min-met',
  partial: 'in-progress',
  failed: 'missed',
  protected: 'protected',
  pending: 'pending',
};
