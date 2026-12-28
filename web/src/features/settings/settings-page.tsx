import {
  Link as TextLink,
  ListRow,
  ListSection,
  NavItem,
  PageLoading,
  SettingsTemplate,
} from '@mikairo/ui';
import {
  Bell,
  CalendarDays,
  Compass,
  Lock,
  type LucideIcon,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Timer,
  UserRound,
} from 'lucide-react';
import { type ComponentType, lazy, Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router';
import { MainPage } from '@/app/layout/main-page';
import { shownName } from '@/features/account/shown-name';
import { useMe } from '@/features/account/use-me';
import { DELETE_PARAM } from '@/features/privacy/delete-account-sheet';
import { EMAIL_PARAM } from '@/features/profile/email-param';
import { SettingsTab } from '@/features/settings/settings-tab';

interface ModalProps {
  onClose: () => void;
}

const ProfileSection = lazy(() =>
  import('@/features/profile/profile-section').then((m) => ({ default: m.ProfileSection })),
);
const PreferencesSection = lazy(() =>
  import('@/features/settings/preferences-section').then((m) => ({
    default: m.PreferencesSection,
  })),
);
const AnswersSection = lazy(() =>
  import('@/features/settings/answers-section').then((m) => ({ default: m.AnswersSection })),
);
const AppSection = lazy(() =>
  import('@/features/settings/app-section').then((m) => ({ default: m.AppSection })),
);
const NotificationsTab = lazy(() =>
  import('@/features/settings/notifications-section').then((m) => ({
    default: m.NotificationsTab,
  })),
);
const FocusTab = lazy(() =>
  import('@/features/settings/focus-section').then((m) => ({ default: m.FocusTab })),
);
const SettingsCalendar = lazy(() =>
  import('@/features/settings/settings-calendar').then((m) => ({ default: m.SettingsCalendar })),
);
const SettingsPrivacy = lazy(() =>
  import('@/features/settings/settings-privacy').then((m) => ({ default: m.SettingsPrivacy })),
);
const SecurityTab = lazy(() =>
  import('@/features/settings/security-section').then((m) => ({ default: m.SecurityTab })),
);

/** Opens on the form on the way back from Google, which an account without a password needs. */
function Profile({ onClose }: ModalProps) {
  const { search } = useLocation();
  return (
    <ProfileSection onClose={onClose} startEditing={new URLSearchParams(search).has(EMAIL_PARAM)} />
  );
}

function Sync({ onClose }: ModalProps) {
  return <AppSection sync onClose={onClose} />;
}

/** The rows of General, in order; each opens its modal over the tab, at its own address. */
const rows = [
  { key: 'profile', icon: UserRound, title: 'sections.profile' },
  { key: 'preferences', icon: SlidersHorizontal, title: 'sections.preferences' },
  { key: 'answers', icon: Compass, title: 'page.answersTitle' },
  { key: 'app', icon: Smartphone, title: 'sections.app' },
] as const satisfies readonly { key: string; icon: LucideIcon; title: string }[];

const modals: Readonly<Record<string, ComponentType<ModalProps>>> = {
  profile: Profile,
  preferences: PreferencesSection,
  answers: AnswersSection,
  app: AppSection,
  sync: Sync,
};

function Calendar() {
  const { t } = useTranslation('settings');
  return (
    <SettingsTab title={t('sections.calendar')} description={t('page.calendar')}>
      <SettingsCalendar />
    </SettingsTab>
  );
}

function Privacy() {
  const { t } = useTranslation('settings');
  return (
    <SettingsTab title={t('page.privacyTitle')} description={t('page.privacy')}>
      <SettingsPrivacy />
    </SettingsTab>
  );
}

function General() {
  const { t } = useTranslation('settings');
  const me = useMe();
  const user = me.data;
  const summaryOf = (row: (typeof rows)[number]['key']) => {
    if (row === 'profile' && user) return `${shownName(user)} · ${user.email}`;
    if (row === 'preferences' && user)
      return [
        t(user.locale === 'en' ? 'preferences.english' : 'preferences.spanish'),
        t(`preferences.${user.theme}`),
        user.timezone.replaceAll('_', ' '),
      ].join(' · ');
    return t(`page.${row}`);
  };
  return (
    <ListSection headingLevel="h2" title={t('page.generalTitle')}>
      {rows.map((row) => (
        <ListRow
          key={row.key}
          as="li"
          divider
          icon={row.icon}
          title={t(row.title)}
          description={summaryOf(row.key)}
          control="chevron"
          asChild
        >
          <Link to={`/settings/${row.key}`} />
        </ListRow>
      ))}
    </ListSection>
  );
}

/** The tabs after General, in the order the owner approved on 28-12-2026. */
const tabs = [
  { key: 'notifications', icon: Bell, title: 'sections.notifications', Tab: NotificationsTab },
  { key: 'focus', icon: Timer, title: 'sections.focus', Tab: FocusTab },
  { key: 'calendar', icon: CalendarDays, title: 'sections.calendar', Tab: Calendar },
  { key: 'privacy', icon: Lock, title: 'page.privacyTitle', Tab: Privacy },
  { key: 'security', icon: ShieldCheck, title: 'page.securityTitle', Tab: SecurityTab },
] as const satisfies readonly {
  key: string;
  icon: LucideIcon;
  title: string;
  Tab: ComponentType;
}[];

/** Addresses of before 28-12-2026, still in emails and bookmarks. */
const moved: Readonly<Record<string, string>> = {
  account: 'security',
  sessions: 'security',
  'starting-point': 'answers',
};

/**
 * Settings (flow 04): six tabs in a side menu that stays in place while the tab scrolls. General
 * opens each of its sections in a modal over it; the others are read in their tab. A phone has no
 * side menu, so General lists the other tabs and each of them links back.
 */
export function SettingsPage() {
  const { t } = useTranslation('settings');
  const navigate = useNavigate();
  const { hash, search } = useLocation();
  const { '*': path = '' } = useParams();
  const key = path.replace(/\/$/, '');
  const title = t('title');

  if (key in moved) return <Navigate to={`/settings/${moved[key]}${search}${hash}`} replace />;
  // The deletion lived in Privacy.
  if (key === 'privacy' && (hash === '#delete' || new URLSearchParams(search).has(DELETE_PARAM)))
    return <Navigate to={`/settings/security?${DELETE_PARAM}=1`} replace />;
  const current = tabs.find((tab) => tab.key === key);
  const Modal = modals[key];
  if (key && !current && !Modal) return <Navigate to="/settings" replace />;
  const Tab = current?.Tab ?? General;

  return (
    <MainPage title={title} description={t('edit.pageHelp')}>
      <SettingsTemplate
        navLabel={title}
        page={current?.key ?? 'general'}
        nav={[
          <NavItem
            key="general"
            icon={Settings}
            label={t('page.generalTitle')}
            current={!current}
            asChild
          >
            <Link to="/settings" />
          </NavItem>,
          ...tabs.map((tab) => (
            <NavItem
              key={tab.key}
              icon={tab.icon}
              label={t(tab.title)}
              current={tab === current}
              asChild
            >
              <Link to={`/settings/${tab.key}`} />
            </NavItem>
          )),
        ]}
        back={
          current ? (
            <TextLink variant="standalone" asChild>
              <Link to="/settings">{t('page.back')}</Link>
            </TextLink>
          ) : null
        }
        index={
          current ? null : (
            <ListSection headingLevel="h2" title={t('page.more')}>
              {tabs.map((tab) => (
                <ListRow
                  key={tab.key}
                  as="li"
                  divider
                  icon={tab.icon}
                  title={t(tab.title)}
                  description={t(`page.${tab.key}`)}
                  control="chevron"
                  asChild
                >
                  <Link to={`/settings/${tab.key}`} />
                </ListRow>
              ))}
            </ListSection>
          )
        }
      >
        <Suspense fallback={<PageLoading label={title} />}>
          <Tab />
        </Suspense>
      </SettingsTemplate>
      {Modal ? (
        <Suspense fallback={null}>
          <Modal key={key} onClose={() => void navigate('/settings', { replace: true })} />
        </Suspense>
      ) : null}
    </MainPage>
  );
}
