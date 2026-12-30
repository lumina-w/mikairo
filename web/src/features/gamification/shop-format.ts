import { useTranslation } from 'react-i18next';
import { formatInstant, formatLocalDate } from '@/shared/lib/dates';

/** The dates and amounts of the Shop in the language and the timezone of the person. */
export function useShopFormat(timeZone: string) {
  const { t, i18n } = useTranslation('shop');
  const locale = i18n.language;
  return {
    locale,
    day: (date: string) =>
      formatLocalDate(date, locale, { weekday: 'long', day: 'numeric', month: 'short' }),
    instant: (iso: string, withTime = false) =>
      formatInstant(iso, timeZone, locale, {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
      }),
    /** An amount in words, such as "6 coins earned" or "4 coins taken". */
    amount: (coins: number) =>
      coins >= 0
        ? t('amount.earned', { count: coins })
        : t('amount.taken', { count: Math.abs(coins) }),
  };
}

export type ShopFormat = ReturnType<typeof useShopFormat>;
