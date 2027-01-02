import { AccountMenu, LanguageSwitch, SegmentedControl, Stack, Text } from '@mikairo/ui';
import { Settings, UserRound } from 'lucide-react';
import { type ComponentProps, lazy, Suspense, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';
import { isCurrent } from '@/app/layout/nav-current';
import { askToLeave, isTimerLocked } from '@/app/layout/timer-lock-store';
import { shellAlert } from '@/app/layout/shell-alert';
import { useChooseTheme } from '@/app/layout/use-choose-theme';
import type { ThemePreference } from '@/app/theme';
import { type User, useMe, useUpdateMe } from '@/features/account/use-me';
import { shownName } from '@/features/account/shown-name';
import { runSync } from '@/shared/offline/sync-engine';

const LogoutDialog = lazy(() =>
  import('@/features/auth/logout-dialog').then((m) => ({ default: m.LogoutDialog })),
);

const ProfileSection = lazy(() =>
  import('@/features/profile/profile-section').then((m) => ({ default: m.ProfileSection })),
);

/**
 * The profile opens over the current page. It is still a link to its place in Settings, so it
 * can be opened in another tab.
 */
function ProfileLink({
  onOpen,
  onClick,
  ...props
}: Omit<ComponentProps<typeof Link>, 'to'> & { onOpen: () => void }) {
  return (
    <Link
      {...props}
      to="/settings/profile"
      onClick={(event) => {
        onClick?.(event);
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        onOpen();
      }}
    />
  );
}

/** The account at the end of the header; nothing until the account is known. */
export function HeaderAccount() {
  const me = useMe();
  return me.data ? <Account user={me.data} /> : null;
}

/**
 * The avatar and its panel: the profile, in the same modal as in Settings, the settings, the
 * language and the theme, which apply at once and go back with a shell alert when they cannot be saved, and the sign out.
 */
function Account({ user }: { user: User }) {
  const { t, i18n } = useTranslation(['common', 'settings']);
  const { pathname } = useLocation();
  const preferences = useUpdateMe();
  const [leaving, setLeaving] = useState(false);
  const [profile, setProfile] = useState(false);
  const themeLabel = useId();
  const { locale, theme } = user;
  const name = shownName(user);

  const signOut = () => {
    const timing = isTimerLocked();
    askToLeave({
      onLeft: () => {
        // Signing out empties the device, so the end of the timer goes to the server first.
        void (timing ? runSync() : Promise.resolve()).then(() => setLeaving(true));
      },
    });
  };

  const changeLocale = (next: 'es' | 'en') => {
    const previous = locale;
    void i18n.changeLanguage(next);
    preferences.mutate(
      { locale: next },
      {
        onSuccess: () => shellAlert.clear('preference'),
        onError: () => {
          void i18n.changeLanguage(previous);
          shellAlert.show({
            key: 'preference',
            title: t('shellAlert.preferenceTitle'),
            body: t('shellAlert.localeReverted'),
            actionLabel: t('shellAlert.tryAgain'),
            onAction: () => changeLocale(next),
          });
        },
      },
    );
  };

  const chooseTheme = useChooseTheme({
    onSaved: () => shellAlert.clear('preference'),
    onFailed: (wanted) =>
      shellAlert.show({
        key: 'preference',
        title: t('shellAlert.preferenceTitle'),
        body: t('shellAlert.themeReverted'),
        actionLabel: t('shellAlert.tryAgain'),
        onAction: () => void chooseTheme(wanted, theme),
      }),
  });

  return (
    <>
      <AccountMenu
        label={t('account.menu', { name })}
        name={name}
        email={user.email}
        photo={user.photo_url ?? undefined}
        links={[
          {
            icon: UserRound,
            label: t('nav.profile'),
            link: <ProfileLink onOpen={() => setProfile(true)} />,
            current: false,
          },
          {
            icon: Settings,
            label: t('nav.settings'),
            link: <Link to="/settings" />,
            current: isCurrent(pathname, '/settings'),
          },
        ]}
        signOut={{ label: t('settings:profile.signOut'), onSelect: signOut }}
      >
        <LanguageSwitch
          label={t('settings:preferences.language')}
          languages={[
            { value: 'es', code: 'ES', name: t('settings:preferences.spanish') },
            { value: 'en', code: 'EN', name: t('settings:preferences.english') },
          ]}
          value={locale}
          onChange={(next) => changeLocale(next === 'en' ? 'en' : 'es')}
        />
        <Stack gap={2}>
          <Text as="span" variant="label" id={themeLabel}>
            {t('settings:preferences.theme')}
          </Text>
          <SegmentedControl
            aria-labelledby={themeLabel}
            value={theme}
            onValueChange={(next) => void chooseTheme(next as ThemePreference, theme)}
            options={[
              { value: 'system', label: t('settings:preferences.system') },
              { value: 'light', label: t('settings:preferences.light') },
              { value: 'dark', label: t('settings:preferences.dark') },
            ]}
          />
        </Stack>
      </AccountMenu>
      {profile && (
        <Suspense fallback={null}>
          <ProfileSection onClose={() => setProfile(false)} />
        </Suspense>
      )}
      {leaving && (
        <Suspense fallback={null}>
          <LogoutDialog onClose={() => setLeaving(false)} />
        </Suspense>
      )}
    </>
  );
}
