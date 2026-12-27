import { useEffect } from 'react';
import { useMe } from '@/features/account/use-me';
import { applyTheme } from '@/app/theme';
import { i18n } from '@/shared/i18n/i18n';

/**
 * The account decides language and theme once it is known (i18n: account
 * `locale` first, browser second); the stored copies only cover the first
 * paint of the next visit.
 */
export function useAccountPreferences(): void {
  const me = useMe();
  const locale = me.data?.locale;
  const theme = me.data?.theme;

  // The shared instance, not the one of `useTranslation`, which is new on every language change:
  // the effect would run again and undo a choice the account has not saved yet (onboarding step 3).
  useEffect(() => {
    if (locale && i18n.language !== locale) void i18n.changeLanguage(locale);
  }, [locale]);

  useEffect(() => {
    if (theme) applyTheme(theme);
  }, [theme]);
}
