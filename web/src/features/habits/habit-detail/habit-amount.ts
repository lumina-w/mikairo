import type { TFunction } from 'i18next';
import { moneyFactor } from '@/features/onboarding/first-habit';
import type { components } from '@/shared/api/schema.gen';
import { formatNumber } from '@/shared/lib/format';

type MeasureUnit = components['schemas']['MeasureUnit'];
type Currency = components['schemas']['Currency'];

/**
 * An amount as the person reads it: money in its currency (USD is stored in cents), a yes or no
 * habit as done or not, any other unit with its short name, singular for one.
 */
export function amountText(
  value: number,
  unit: MeasureUnit,
  currency: Currency | null,
  t: TFunction,
  locale: string,
): string {
  if (unit === 'yes_no') return t('habitDetail:page.yesNo', { count: value });
  if (unit === 'money') {
    const code = currency ?? 'cop';
    return `${formatNumber(value / moneyFactor(unit, code), locale)} ${code.toUpperCase()}`;
  }
  return `${formatNumber(value, locale)} ${t(`onboarding:firstHabit.units.${unit}.short`, { count: value })}`;
}
