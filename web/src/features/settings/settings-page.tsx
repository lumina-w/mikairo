import { Card, ListRow, PageLoading, Stack } from '@mikairo/ui';
import {
  Bell,
  CalendarDays,
  Compass,
  Lock,
  type LucideIcon,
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
import { useCalendarIntegration } from '@/features/integrations/use-calendar';
import { DELETE_PARAM } from '@/features/privacy/delete-account-sheet';
import { EMAIL_PARAM } from '@/features/profile/email-param';
import { SectionPanel } from '@/features/settings/section-panel';
import { SettingsCalendar } from '@/features/settings/settings-calendar';
import { SettingsPrivacy } from '@/features/settings/settings-privacy';
import { useOnline } from '@/shared/hooks/use-online';

interface SectionProps {
  onClose: () => void;
}

const ProfileSection = lazy(() =>
  import('@/features/profile/profile-section').then((m) => ({ default: m.ProfileSection })),
);
const AnswersSection = lazy(() =>
  import('@/features/settings/answers-section').then((m) => ({ default: m.AnswersSection })),
);
const PreferencesSection = lazy(() =>
  import('@/features/settings/preferences-section').then((m) => ({
    default: m.PreferencesSection,
  })),
);
const NotificationsSection = lazy(() =>
  import('@/features/settings/notifications-section').then((m) => ({
    default: m.NotificationsSection,
  })),
);
const FocusSection = lazy(() =>
  import('@/features/settings/focus-section').then((m) => ({ default: m.FocusSection })),
);
const SecuritySection = lazy(() =>
  import('@/features/settings/security-section').then((m) => ({ default: m.SecuritySection })),
);
const AppSection = lazy(() =>
  import('@/features/settings/app-section').then((m) => ({ default: m.AppSection })),
);

/** Opens on the form on the way back from Google, which an account without a password needs. */
function Profile({ onClose }: SectionProps) {
  const { search } = useLocation();
  return (
    <ProfileSection onClose={onClose} startEditing={new URLSearchParams(search).has(EMAIL_PARAM)} />
  );
}

function Calendar({ onClose }: SectionProps) {
  const { t } = useTranslation('settings');
  return (
    <SectionPanel title={t('sections.calendar')} description={t('page.calendar')} onClose={onClose}>
      <SettingsCalendar />
    </SectionPanel>
  );
}

function Privacy({ onClose }: SectionProps) {
  const { t } = useTranslation('settings');
  return (
    <SectionPanel title={t('page.privacyTitle')} description={t('page.privacy')} onClose={onClose}>
      <SettingsPrivacy />
    </SectionPanel>
  );
}

function Sync({ onClose }: SectionProps) {
  return <AppSection sync onClose={onClose} />;
}

/** The cards of the page, in order; the last part of the address is the section that is open. */
const sections = [
  { key: 'profile', icon: UserRound, title: 'sections.profile', Section: Profile },
  { key: 'answers', icon: Compass, title: 'page.answersTitle', Section: AnswersSection },
  {
    key: 'preferences',
    icon: SlidersHorizontal,
    title: 'sections.preferences',
    Section: PreferencesSection,
  },
  {
    key: 'notifications',
    icon: Bell,
    title: 'sections.notifications',
    Section: NotificationsSection,
  },
  { key: 'focus', icon: Timer, title: 'sections.focus', Section: FocusSection },
  { key: 'security', icon: ShieldCheck, title: 'page.securityTitle', Section: SecuritySection },
  { key: 'calendar', icon: CalendarDays, title: 'sections.calendar', Section: Calendar },
  { key: 'privacy', icon: Lock, title: 'page.privacyTitle', Section: Privacy },
  { key: 'app', icon: Smartphone, title: 'sections.app', Section: AppSection },
] as const satisfies readonly {
  key: string;
  icon: LucideIcon;
  title: string;
  Section: ComponentType<SectionProps>;
}[];

/** Addresses of before 28-12-2026, still in emails and bookmarks. */
const moved: Readonly<Record<string, string>> = {
  account: 'security',
  sessions: 'security',
  'starting-point': 'answers',
};

/**
 * Settings (flow 04): one card for each section with what it holds. A section opens in a modal
 * over the page, read only first, and its address opens it directly.
 */
export function SettingsPage() {
  const { t } = useTranslation(['settings', 'common']);
  const navigate = useNavigate();
  const { hash, search } = useLocation();
  const { '*': path = '' } = useParams();
  const online = useOnline();
  const me = useMe();
  const calendar = useCalendarIntegration({ enabled: online });
  const key = path.replace(/\/$/, '');
  const title = t('title');

  if (key in moved) return <Navigate to={`/settings/${moved[key]}${search}${hash}`} replace />;
  // The deletion lived in Privacy.
  if (key === 'privacy' && (hash === '#delete' || new URLSearchParams(search).has(DELETE_PARAM)))
    return <Navigate to={`/settings/security?${DELETE_PARAM}=1`} replace />;
  const Section = key === 'sync' ? Sync : sections.find((section) => section.key === key)?.Section;
  if (key && !Section) return <Navigate to="/settings" replace />;

  const user = me.data;
  const summaryOf = (section: (typeof sections)[number]['key']) => {
    if (section === 'profile' && user) return `${shownName(user)} · ${user.email}`;
    if (section === 'preferences' && user)
      return [
        t(user.locale === 'en' ? 'preferences.english' : 'preferences.spanish'),
        t(`preferences.${user.theme}`),
        user.timezone.replaceAll('_', ' '),
      ].join(' · ');
    if (section === 'calendar' && calendar.data)
      return `${t('calendar.title')} · ${t(
        calendar.data.connected ? 'calendar.connected' : 'calendar.notConnected',
      )}`;
    return t(`page.${section}`);
  };

  return (
    <MainPage title={title} description={t('edit.pageHelp')}>
      <Stack as="ul" columns={2} gap={3}>
        {sections.map((section) => (
          <Card key={section.key} as="li">
            <ListRow
              icon={section.icon}
              title={t(section.title)}
              description={summaryOf(section.key)}
              control="chevron"
              asChild
            >
              <Link to={`/settings/${section.key}`} />
            </ListRow>
          </Card>
        ))}
      </Stack>
      {Section ? (
        <Suspense fallback={<PageLoading label={title} />}>
          <Section key={key} onClose={() => void navigate('/settings', { replace: true })} />
        </Suspense>
      ) : null}
    </MainPage>
  );
}
