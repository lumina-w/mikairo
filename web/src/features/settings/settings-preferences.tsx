import {
  Banner,
  Button,
  ListRow,
  ListSection,
  SegmentedControl,
  SelectField,
  Stack,
  WeekStartPreview,
  type WeekStartPreviewWeek,
} from '@mikairo/ui';
import { CalendarDays, Clock, Globe, MapPin, SunMoon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { User } from '@/features/account/use-me';
import { busy } from '@/features/auth/field-copy';
import { SettingSheet } from '@/features/settings/settings-sheet';
import { useSaveMe } from '@/features/settings/use-save-me';
import {
  pendingWeekStart,
  type WeekSpan,
  weekStartChange,
  weekStartInForce,
} from '@/features/settings/week-start-change';
import {
  deviceTimeZone,
  formatLocalDate,
  todayIn,
  weekdayIndex,
  type WeekStartDay,
} from '@/shared/lib/dates';

type Preference = 'locale' | 'theme' | 'timezone' | 'week';

const DAYS: WeekStartDay[] = [0, 1, 2, 3, 4, 5, 6];

/** IANA zones the browser knows, with the given one first. */
function timeZoneOptions(first: string) {
  const zones =
    typeof Intl.supportedValuesOf === 'function' ? Intl.supportedValuesOf('timeZone') : [first];
  return [first, ...zones.filter((zone) => zone !== first)].map((zone) => ({
    value: zone,
    label: zone.replaceAll('_', ' '),
  }));
}

/** The localized weekday name of a contract day (0 = Monday), from a known Monday. */
function dayName(day: number, locale: string, width: 'long' | 'narrow' = 'long') {
  return new Intl.DateTimeFormat(locale, { weekday: width }).format(
    new Date(Date.UTC(2026, 10, 2 + day, 12)),
  );
}

/**
 * Settings › Preferences (flow 04): language and theme apply at once (decision 6), the time zone
 * says when the device's differs (decision 5), and the week start day shows the transition week
 * before it is saved (decisions 3 and 4).
 */
export function PreferencesSection({ user }: { user: User }) {
  const { t, i18n } = useTranslation('settings');
  const [open, setOpen] = useState<Preference | null>(null);
  const [mismatchDismissed, setMismatchDismissed] = useState(false);
  const me = useSaveMe(user);
  const device = deviceTimeZone();
  const today = todayIn(user.timezone);
  const pending = pendingWeekStart(user.week_starts, today);
  const close = () => setOpen(null);
  const mismatch = device !== user.timezone && !mismatchDismissed;
  return (
    <>
      <ListSection
        title={t('sections.preferences')}
        banner={
          mismatch ? (
            <Banner
              tone="info"
              title={t('edit.zoneMismatchTitle')}
              dismissLabel={t('edit.dismiss')}
              onDismiss={() => setMismatchDismissed(true)}
              action={
                <Button
                  variant="secondary"
                  size="sm"
                  icon={MapPin}
                  {...busy(me.saving, t('edit.saving'))}
                  onClick={() => me.save({ timezone: device }, () => undefined)}
                >
                  {t('edit.useDeviceZone')}
                </Button>
              }
            >
              {t('edit.zoneMismatchBody', {
                device: device.replaceAll('_', ' '),
                account: user.timezone.replaceAll('_', ' '),
              })}
            </Banner>
          ) : undefined
        }
      >
        <ListRow
          as="li"
          divider
          icon={Globe}
          title={t('preferences.language')}
          value={user.locale === 'en' ? t('preferences.english') : t('preferences.spanish')}
          control="chevron"
          onClick={() => setOpen('locale')}
        />
        <ListRow
          as="li"
          divider
          icon={SunMoon}
          title={t('preferences.theme')}
          value={t(`preferences.${user.theme}`)}
          control="chevron"
          onClick={() => setOpen('theme')}
        />
        <ListRow
          as="li"
          divider
          icon={Clock}
          title={t('preferences.timezone')}
          value={user.timezone.replaceAll('_', ' ')}
          control="chevron"
          onClick={() => setOpen('timezone')}
        />
        <ListRow
          as="li"
          divider
          icon={CalendarDays}
          title={t('preferences.weekStart')}
          value={dayName(
            weekStartInForce(user.week_starts, today, user.week_start_day as WeekStartDay),
            i18n.language,
          )}
          description={
            pending
              ? t('edit.weekPending', {
                  day: dayName(pending.day, i18n.language),
                  date: formatLocalDate(pending.effective_on, i18n.language, {
                    day: 'numeric',
                    month: 'long',
                  }),
                })
              : undefined
          }
          control="chevron"
          onClick={() => setOpen('week')}
        />
      </ListSection>
      {open === 'locale' && <LocaleSheet user={user} onClose={close} />}
      {open === 'theme' && <ThemeSheet user={user} onClose={close} />}
      {open === 'timezone' && <TimeZoneSheet user={user} onClose={close} />}
      {open === 'week' && <WeekStartSheet user={user} onClose={close} />}
    </>
  );
}

interface SheetProps {
  onClose: () => void;
  user: User;
}

function LocaleSheet({ user, onClose }: SheetProps) {
  const { t } = useTranslation('settings');
  const me = useSaveMe(user);
  const [value, setValue] = useState<string>(user.locale);
  return (
    <SettingSheet
      open
      title={t('preferences.language')}
      description={t('edit.languageHelp')}
      saving={me.saving}
      conflict={me.conflict}
      onReload={me.reload}
      invalidReason={value === user.locale ? t('edit.unchanged') : undefined}
      onClose={onClose}
      onSave={() => me.save({ locale: value === 'en' ? 'en' : 'es' }, onClose)}
    >
      <SegmentedControl
        aria-label={t('preferences.language')}
        value={value}
        fullWidth
        onValueChange={setValue}
        options={[
          { value: 'es', label: t('preferences.spanish'), lang: 'es' },
          { value: 'en', label: t('preferences.english'), lang: 'en' },
        ]}
      />
    </SettingSheet>
  );
}

function ThemeSheet({ user, onClose }: SheetProps) {
  const { t } = useTranslation('settings');
  const me = useSaveMe(user);
  const [value, setValue] = useState<string>(user.theme);
  return (
    <SettingSheet
      open
      title={t('preferences.theme')}
      description={t('edit.themeHelp')}
      saving={me.saving}
      conflict={me.conflict}
      onReload={me.reload}
      invalidReason={value === user.theme ? t('edit.unchanged') : undefined}
      onClose={onClose}
      onSave={() => me.save({ theme: value as User['theme'] }, onClose)}
    >
      <SegmentedControl
        aria-label={t('preferences.theme')}
        value={value}
        fullWidth
        onValueChange={setValue}
        options={[
          { value: 'system', label: t('preferences.system') },
          { value: 'light', label: t('preferences.light') },
          { value: 'dark', label: t('preferences.dark') },
        ]}
      />
    </SettingSheet>
  );
}

function TimeZoneSheet({ user, onClose }: SheetProps) {
  const { t } = useTranslation(['settings', 'onboarding']);
  const me = useSaveMe(user);
  const device = deviceTimeZone();
  const [value, setValue] = useState(user.timezone);
  const zones = useMemo(() => timeZoneOptions(device), [device]);
  return (
    <SettingSheet
      open
      title={t('preferences.timezone')}
      description={t('edit.timezoneHelp')}
      saving={me.saving}
      conflict={me.conflict}
      onReload={me.reload}
      invalidReason={value === user.timezone ? t('edit.unchanged') : undefined}
      onClose={onClose}
      onSave={() => me.save({ timezone: value }, onClose)}
    >
      <SelectField
        label={t('preferences.timezone')}
        placeholder={t('onboarding:step1.timezonePlaceholder')}
        hint={value === device ? t('onboarding:step1.detected') : undefined}
        value={value}
        onValueChange={setValue}
        options={zones}
        filterable
        labels={{
          empty: t('onboarding:step1.zoneEmpty'),
          filter: t('onboarding:step1.zoneSearch'),
          results: (count) => t('onboarding:step1.zoneResults', { count }),
        }}
      />
    </SettingSheet>
  );
}

function WeekStartSheet({ user, onClose }: SheetProps) {
  const { t, i18n } = useTranslation('settings');
  const me = useSaveMe(user);
  const today = todayIn(user.timezone);
  const current = weekStartInForce(user.week_starts, today, user.week_start_day as WeekStartDay);
  const [value, setValue] = useState<WeekStartDay>(user.week_start_day as WeekStartDay);
  const change = weekStartChange(current, value, today);
  const locale = i18n.language;

  const describe = (week: WeekSpan, label: string): WeekStartPreviewWeek => {
    const first = formatLocalDate(week.start, locale, { weekday: 'long', day: 'numeric' });
    const last = formatLocalDate(week.end, locale, {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    return {
      label,
      range: week.days.length === 1 ? last : t('edit.weekRange', { first, last }),
      length: t('edit.weekLength', { count: week.days.length }),
      days: week.days.map((day) => ({
        letter: dayName(weekdayIndex(day), locale, 'narrow'),
        today: day === today,
      })),
    };
  };

  return (
    <SettingSheet
      open
      title={t('preferences.weekStart')}
      description={t('edit.weekHelp')}
      saving={me.saving}
      conflict={me.conflict}
      onReload={me.reload}
      invalidReason={value === user.week_start_day ? t('edit.unchanged') : undefined}
      onClose={onClose}
      onSave={() => me.save({ week_start_day: value }, onClose)}
    >
      <Stack gap={4}>
        <SelectField
          label={t('preferences.weekStart')}
          placeholder={t('preferences.weekStart')}
          value={String(value)}
          onValueChange={(next) => setValue(Number(next) as WeekStartDay)}
          options={DAYS.map((day) => ({ value: String(day), label: dayName(day, locale) }))}
          labels={{ empty: t('edit.notSet') }}
        />
        {change && (
          <WeekStartPreview
            transition={describe(change.transition, t('edit.transitionWeek'))}
            firstWeek={describe(change.firstWeek, t('edit.firstWeek'))}
            note={t('edit.weekNote')}
          />
        )}
      </Stack>
    </SettingSheet>
  );
}
