import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';

/** The refusals of the Shop's operations that have their own words (flow 19, R19). */
const SHOP_ERRORS = new Set([
  'insufficient_coins',
  'freeze_limit_reached',
  'freeze_not_available',
  'freeze_window_closed',
  'period_already_protected',
  'period_not_failed',
  'period_not_closed',
  'freeze_habit_not_eligible',
  'freeze_week_used',
  'freeze_consecutive_day',
  'freeze_day_taken',
]);

/** The Shop's own words for its refusals; any other failure in the app's words for its kind. */
export function shopFailureText(error: unknown, t: (key: string) => string): string {
  if (isApiError(error) && SHOP_ERRORS.has(error.code)) return t(`shop:errors.${error.code}`);
  return describeError(error);
}
