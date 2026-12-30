import { useTranslation } from 'react-i18next';
import type { Currency, SavingsPlan } from '@/features/savings/savings-math';
import type { SavingsMovement } from '@/features/savings/savings-movements';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { addDaysLocal, formatLocalDate, type LocalDate } from '@/shared/lib/dates';

/** Amounts are stored in pesos and in US cents. */
export const moneyScale = (currency: Currency) => (currency === 'usd' ? 100 : 1);

export function formatMoney(value: number, currency: Currency, locale: string): string {
  const scaled = value / moneyScale(currency);
  const digits = Number.isInteger(scaled) ? 0 : 2;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currency.toUpperCase(),
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(scaled);
}

/** The name of an ISO weekday, counted from a Monday. */
export const weekdayName = (weekday: number, locale: string) =>
  formatLocalDate(addDaysLocal('2027-01-04', weekday - 1), locale, { weekday: 'long' });

/** How much of the total is saved, from 0 to 100. */
export const progressOf = (plan: Pick<SavingsPlan, 'saved' | 'total'>) =>
  Math.min(100, Math.max(0, Math.floor((plan.saved / plan.total) * 100)));

/** The words every view of a savings plan shares. */
export function useSavingsText(currency: Currency) {
  const { t, i18n } = useTranslation('savings');
  const locale = i18n.language;
  const money = (value: number) => formatMoney(value, currency, locale);
  const day = (date: LocalDate) => formatLocalDate(date, locale, { day: 'numeric', month: 'long' });
  const longDay = (date: LocalDate) =>
    formatLocalDate(date, locale, { day: 'numeric', month: 'long', year: 'numeric' });
  return {
    money,
    day,
    longDay,
    figure: (plan: SavingsPlan) =>
      t('figure', { saved: money(plan.saved), total: money(plan.total) }),
    stateLabel: (plan: SavingsPlan) => {
      if (plan.state === 'ahead' || plan.state === 'behind')
        return t(`state.${plan.state}`, { amount: money(Math.abs(plan.balance)) });
      if (plan.state === 'not_started') return t('state.not_started', { day: day(plan.first_day) });
      return t(`state.${plan.state}`);
    },
    /** What the period asks for, what is left of it or what comes next. */
    contribution: (plan: SavingsPlan): string | undefined => {
      const { frequency, pending, contributed, next_contribution: next } = plan;
      if (plan.state === 'complete') return undefined;
      if (plan.state === 'overdue') return t('ask.missing', { amount: money(plan.missing) });
      if (plan.state === 'not_started')
        return t(`ask.each.${frequency}`, { amount: money(plan.contribution) });
      if (pending > 0)
        return t(contributed > 0 ? `ask.rest.${frequency}` : `ask.now.${frequency}`, {
          amount: money(pending),
          day: plan.due_on ? day(plan.due_on) : '',
        });
      return next > 0
        ? t(`ask.done.${frequency}`, { amount: money(next) })
        : t(`ask.doneLast.${frequency}`);
    },
    /** How often the plan asks for money, and on which day. */
    schedule: ({ frequency, day: on }: SavingsPlan) =>
      frequency === 'monthly'
        ? t('facts.monthly', { day: on })
        : t(`facts.${frequency}`, { day: weekdayName(on, locale) }),
    projection: (plan: SavingsPlan): string | undefined =>
      plan.projected_on ? t('projection', { day: longDay(plan.projected_on) }) : undefined,
    explain: (error: unknown): string => {
      const known = isApiError(error) ? t(`errors.${error.code}`, { defaultValue: '' }) : '';
      return known || describeError(error);
    },
  };
}

/** What the row of a movement shows, in the page of its plan and in its detail of Today. */
export function useMovementRow(currency: Currency) {
  const { t, i18n } = useTranslation('savings');
  return (row: SavingsMovement, { index, waiting }: { index: number; waiting: boolean }) => {
    const note = [
      row.amount < 0 ? t('movements.taken') : '',
      row.note ?? '',
      waiting ? t('movements.waiting') : '',
    ]
      .filter(Boolean)
      .join(' · ');
    return {
      as: 'li' as const,
      divider: index > 0,
      date: row.local_date,
      locale: i18n.language,
      value: row.amount / moneyScale(currency),
      numberFormat: {
        style: 'currency',
        currency: currency.toUpperCase(),
        maximumFractionDigits: moneyScale(currency) > 1 ? 2 : 0,
      } as const,
      ...(note ? { note } : {}),
    };
  };
}
