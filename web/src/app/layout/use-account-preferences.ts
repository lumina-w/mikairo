import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { applyTheme } from '@/app/theme';

/**
 * The account decides language and theme once it is known (i18n: account
 * `locale` first, browser second); the stored copies only cover the first
 * paint of the next visit.
 */
export function useAccountPreferences(): void {
  const me = useMe();
  const { i18n } = useTranslation();
  const locale = me.data?.locale;
  const theme = me.data?.theme;

  useEffect(() => {
    if (locale && i18n.language !== locale) void i18n.changeLanguage(locale);
  }, [locale, i18n]);

  useEffect(() => {
    if (theme) applyTheme(theme);
  }, [theme]);
}
