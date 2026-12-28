import {
  Button,
  ListRow,
  ListSection,
  NavItem,
  PageLoading,
  PageTemplate,
  SettingsTemplate,
  Stack,
} from '@mikairo/ui';
import {
  Bell,
  BookOpen,
  CalendarDays,
  Compass,
  Download,
  Lock,
  Mail,
  RefreshCw,
  Settings,
  ShieldCheck,
  Smartphone,
  Timer,
} from 'lucide-react';
import { lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router';
import { env } from '@/app/env/env';
import { shouldFocusHeading } from '@/app/routing/route-focus';
import { useMe } from '@/features/account/use-me';
import { useCalendarIntegration } from '@/features/integrations/use-calendar';
import { SettingsCalendar } from '@/features/settings/settings-calendar';
import { PreferencesSection } from '@/features/settings/settings-preferences';
import { useInstallPrompt } from '@/features/settings/use-install-prompt';
import { usePublicProduct } from '@/shared/api/catalog';
import { useOnline } from '@/shared/hooks/use-online';

const SettingsNotifications = lazy(() =>
  import('@/features/settings/settings-notifications').then((m) => ({
    default: m.SettingsNotifications,
  })),
);
const SettingsFocus = lazy(() =>
  import('@/features/settings/settings-focus').then((m) => ({ default: m.SettingsFocus })),
);
const SettingsPrivacy = lazy(() =>
  import('@/features/settings/settings-privacy').then((m) => ({ default: m.SettingsPrivacy })),
);
const SettingsAccount = lazy(() =>
  import('@/features/settings/settings-account').then((m) => ({ default: m.SettingsAccount })),
);
const SettingsStartingPoint = lazy(() =>
  import('@/features/settings/settings-starting-point').then((m) => ({
    default: m.SettingsStartingPoint,
  })),
);
const SettingsSync = lazy(() =>
  import('@/features/settings/settings-sync').then((m) => ({ default: m.SettingsSync })),
);

/** Settings › General (15a, 15h, flow 04): preferences, the way to the other sections, and the app. */
function SettingsIndex() {
  const { t } = useTranslation(['settings', 'common']);
  const online = useOnline();
  const me = useMe();
  const calendar = useCalendarIntegration({ enabled: online });
  const product = usePublicProduct();
  const install = useInstallPrompt();

  if (!me.data) return <PageLoading label={t('title')} />;
  const user = me.data;
  const supportEmail = product.data?.support_email || env.supportEmail;
  const newWindow = t('common:a11y.newWindow');

  return (
    <Stack gap={6}>
      <PreferencesSection user={user} />
      <ListSection title={t('sections.account')}>
        <ListRow
          as="li"
          divider
          icon={ShieldCheck}
          title={t('nav.account')}
          description={t('edit.accountHelp')}
          control="chevron"
          asChild
        >
          <Link to="/settings/account" />
        </ListRow>
        <ListRow
          as="li"
          divider
          icon={Compass}
          title={t('nav.startingPoint')}
          description={t('edit.startingPointHelp')}
          control="chevron"
          asChild
        >
          <Link to="/settings/starting-point" />
        </ListRow>
      </ListSection>
      <ListSection title={t('sections.calendar')}>
        <ListRow
          as="li"
          divider
          icon={CalendarDays}
          title={t('calendar.title')}
          value={calendar.data?.connected ? t('calendar.connected') : t('calendar.notConnected')}
          control="chevron"
          asChild
        >
          <Link to="/settings/calendar" />
        </ListRow>
      </ListSection>
      <ListSection title={t('sections.notificationsAndFocus')}>
        <ListRow
          as="li"
          divider
          icon={Bell}
          title={t('notifications.browserPermission')}
          control="chevron"
          asChild
        >
          <Link to="/settings/notifications" />
        </ListRow>
        <ListRow as="li" divider icon={Timer} title={t('focus.title')} control="chevron" asChild>
          <Link to="/settings/focus" />
        </ListRow>
      </ListSection>
      <ListSection title={t('sections.dataPrivacy')}>
        <ListRow
          as="li"
          divider
          icon={Download}
          title={t('privacy.export')}
          control="chevron"
          asChild
        >
          <Link to="/settings/privacy" />
        </ListRow>
        <ListRow as="li" divider icon={RefreshCw} title={t('nav.sync')} control="chevron" asChild>
          <Link to="/settings/sync" />
        </ListRow>
        {env.privacyPolicyUrl ? (
          <ListRow
            as="li"
            divider
            icon={Lock}
            title={t('privacy.policy')}
            control="external"
            href={env.privacyPolicyUrl}
            externalLabel={newWindow}
          />
        ) : null}
      </ListSection>
      <ListSection
        title={t('sections.app')}
        footer={install.ios && !install.installed ? t('app.iosHelp') : undefined}
      >
        {install.installed ? (
          <ListRow
            as="li"
            divider
            icon={Smartphone}
            title={t('app.install', { appName: env.appName })}
            description={t('app.installed')}
          />
        ) : (
          <ListRow
            as="li"
            divider
            icon={Smartphone}
            title={t('app.install', { appName: env.appName })}
            description={t('app.installHelp')}
            control="button"
            action={
              install.canPrompt ? (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Smartphone}
                  onClick={() => void install.prompt()}
                >
                  {t('app.installBtn')}
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  icon={Smartphone}
                  disabled
                  disabledReason={t('edit.installUnavailable')}
                >
                  {t('app.installBtn')}
                </Button>
              )
            }
          />
        )}
        {product.data?.docs_url ? (
          <ListRow
            as="li"
            divider
            icon={BookOpen}
            title={t('app.docs')}
            control="external"
            href={product.data.docs_url}
            externalLabel={newWindow}
          />
        ) : null}
        {supportEmail ? (
          <ListRow
            as="li"
            divider
            icon={Mail}
            title={t('app.support')}
            control="external"
            href={`mailto:${supportEmail}`}
            externalLabel={newWindow}
          />
        ) : null}
        <ListRow as="li" divider title={t('app.version')} value={`${__APP_VERSION__} · MVP`} />
      </ListSection>
    </Stack>
  );
}

const pages = [
  { to: '/settings', key: 'general', icon: Settings },
  { to: '/settings/account', key: 'account', icon: ShieldCheck },
  { to: '/settings/starting-point', key: 'startingPoint', icon: Compass },
  { to: '/settings/calendar', key: 'calendar', icon: CalendarDays },
  { to: '/settings/notifications', key: 'notifications', icon: Bell },
  { to: '/settings/focus', key: 'focus', icon: Timer },
  { to: '/settings/privacy', key: 'privacy', icon: Lock },
  { to: '/settings/sync', key: 'sync', icon: RefreshCw },
] as const;

/** Settings with sub-pages; from 1024 px a 220 px sub-navigation sits beside them. */
export function SettingsPage() {
  const { t } = useTranslation(['settings', 'common']);
  const { pathname } = useLocation();
  const label = (key: (typeof pages)[number]['key']) =>
    key === 'general' || key === 'account' || key === 'startingPoint' || key === 'sync'
      ? t(`nav.${key}`)
      : t(`sections.${key}`);
  const title = t('title');
  return (
    <PageTemplate
      title={title}
      description={t('edit.pageHelp')}
      documentTitle={t('common:pageTitle', { page: title })}
      focusTitle={shouldFocusHeading()}
    >
      <SettingsTemplate
        navLabel={title}
        nav={pages.map((page) => (
          <NavItem
            key={page.key}
            icon={page.icon}
            label={label(page.key)}
            current={pathname.replace(/\/$/, '') === page.to}
            asChild
          >
            <Link to={page.to} />
          </NavItem>
        ))}
      >
        <Suspense fallback={<PageLoading label={title} />}>
          <Routes>
            <Route index element={<SettingsIndex />} />
            <Route path="account" element={<SettingsAccount />} />
            <Route path="starting-point" element={<SettingsStartingPoint />} />
            <Route path="calendar" element={<SettingsCalendar />} />
            <Route path="notifications" element={<SettingsNotifications />} />
            <Route path="focus" element={<SettingsFocus />} />
            <Route path="privacy" element={<SettingsPrivacy />} />
            {/* The devices are part of the account since 28-12-2026; the older address still works. */}
            <Route path="sessions" element={<Navigate to="/settings/account" replace />} />
            <Route path="sync" element={<SettingsSync />} />
          </Routes>
        </Suspense>
      </SettingsTemplate>
    </PageTemplate>
  );
}
