import {
  Banner,
  Button,
  SegmentedControl,
  SelectField,
  Stack,
  Text,
  WeekStartPreview,
  type WeekStartPreviewWeek,
} from '@mikairo/ui';
import { MapPin } from 'lucide-react';
import { useId, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type User, useMe } from '@/features/account/use-me';
import { busy } from '@/features/auth/field-copy';
import { SettingsSection } from '@/features/settings/settings-section';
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

const draftOf = (user: User) => ({
  locale: user.locale,
  theme: user.theme,
  timezone: user.timezone,
  week_start_day: user.week_start_day as WeekStartDay,
});

/** Settings › Preferences (flow 04). */
export function PreferencesSection({ onClose }: { onClose: () => void }) {
  const me = useMe();
  return me.data ? <Preferences user={me.data} onClose={onClose} /> : null;
}

/** The transition week and the first full one when the week starts on another day (decision 3). */
function WeekChange({ user, day }: { user: User; day: WeekStartDay }) {
  const { t, i18n } = useTranslation('settings');
  const today = todayIn(user.timezone);
  const current = weekStartInForce(user.week_starts, today, user.week_start_day as WeekStartDay);
  const change = weekStartChange(current, day, today);
  const locale = i18n.language;
  if (!change) return null;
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
      days: week.days.map((each) => ({
        letter: dayName(weekdayIndex(each), locale, 'narrow'),
        today: each === today,
      })),
    };
  };
  return (
    <WeekStartPreview
      transition={describe(change.transition, t('edit.transitionWeek'))}
      firstWeek={describe(change.firstWeek, t('edit.firstWeek'))}
      note={t('edit.weekNote')}
    />
  );
}

/**
 * The language, the theme, the time zone and the first day of the week, saved together. The time
 * zone says when the device's differs (decision 5), and a new first day shows the transition week
 * before it is saved (decisions 3 and 4).
 */
function Preferences({ user, onClose }: { user: User; onClose: () => void }) {
  const { t, i18n } = useTranslation(['settings', 'onboarding']);
  const languageLabel = useId();
  const themeLabel = useId();
  const save = useSaveMe(user);
  const [draft, setDraft] = useState(() => draftOf(user));
  const [mismatchDismissed, setMismatchDismissed] = useState(false);
  const device = deviceTimeZone();
  const zones = useMemo(() => timeZoneOptions(device), [device]);
  const today = todayIn(user.timezone);
  const pending = pendingWeekStart(user.week_starts, today);
  const saved = draftOf(user);
  const changes = Object.fromEntries(
    Object.entries(draft).filter(([key, value]) => value !== saved[key as keyof typeof saved]),
  ) as Partial<typeof draft>;
  const set = (patch: Partial<typeof draft>) => setDraft((current) => ({ ...current, ...patch }));
  const zoneName = (zone: string) => zone.replaceAll('_', ' ');
  const inForce = dayName(
    weekStartInForce(user.week_starts, today, user.week_start_day as WeekStartDay),
    i18n.language,
  );

  return (
    <SettingsSection
      title={t('sections.preferences')}
      description={t('page.preferences')}
      onClose={onClose}
      facts={[
        {
          label: t('preferences.language'),
          value: t(user.locale === 'en' ? 'preferences.english' : 'preferences.spanish'),
        },
        { label: t('preferences.theme'), value: t(`preferences.${user.theme}`) },
        { label: t('preferences.timezone'), value: zoneName(user.timezone) },
        {
          label: t('preferences.weekStart'),
          value: pending
            ? `${inForce} (${t('edit.weekPending', {
                day: dayName(pending.day, i18n.language),
                date: formatLocalDate(pending.effective_on, i18n.language, {
                  day: 'numeric',
                  month: 'long',
                }),
              })})`
            : inForce,
        },
      ]}
      banner={
        save.error ? (
          <Banner
            tone="error"
            title={t('edit.failedTitle')}
            action={null}
            dismissLabel={t('edit.dismiss')}
            onDismiss={save.reset}
          >
            {save.error.message ?? t('privacy.consentFailed')}
          </Banner>
        ) : null
      }
      viewBanner={
        device !== user.timezone && !mismatchDismissed ? (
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
                {...busy(save.saving, t('edit.saving'))}
                onClick={() => save.save({ timezone: device }, () => undefined)}
              >
                {t('edit.useDeviceZone')}
              </Button>
            }
          >
            {t('edit.zoneMismatchBody', {
              device: zoneName(device),
              account: zoneName(user.timezone),
            })}
          </Banner>
        ) : null
      }
      form={{
        title: t('edit.preferencesTitle'),
        dirty: Object.keys(changes).length > 0,
        saving: save.saving,
        conflict: save.conflict,
        onReload: save.reload,
        onReset: () => {
          setDraft(draftOf(user));
          save.reset();
        },
        onSave: (done) => save.save(changes, done),
        children: (
          <>
            <Stack gap={2}>
              <Text as="span" variant="label" id={languageLabel}>
                {t('preferences.language')}
              </Text>
              <SegmentedControl
                aria-labelledby={languageLabel}
                value={draft.locale}
                onValueChange={(next) => set({ locale: next === 'en' ? 'en' : 'es' })}
                options={[
                  { value: 'es', label: t('preferences.spanish'), lang: 'es' },
                  { value: 'en', label: t('preferences.english'), lang: 'en' },
                ]}
              />
            </Stack>
            <Stack gap={2}>
              <Text as="span" variant="label" id={themeLabel}>
                {t('preferences.theme')}
              </Text>
              <SegmentedControl
                aria-labelledby={themeLabel}
                value={draft.theme}
                onValueChange={(next) => set({ theme: next as User['theme'] })}
                options={[
                  { value: 'system', label: t('preferences.system') },
                  { value: 'light', label: t('preferences.light') },
                  { value: 'dark', label: t('preferences.dark') },
                ]}
              />
            </Stack>
            <SelectField
              label={t('preferences.timezone')}
              placeholder={t('onboarding:step1.timezonePlaceholder')}
              hint={
                draft.timezone === device ? t('onboarding:step1.detected') : t('edit.timezoneHelp')
              }
              value={draft.timezone}
              onValueChange={(timezone) => set({ timezone })}
              options={zones}
              filterable
              labels={{
                empty: t('onboarding:step1.zoneEmpty'),
                filter: t('onboarding:step1.zoneSearch'),
                results: (count) => t('onboarding:step1.zoneResults', { count }),
              }}
            />
            <SelectField
              label={t('preferences.weekStart')}
              placeholder={t('preferences.weekStart')}
              value={String(draft.week_start_day)}
              onValueChange={(next) => set({ week_start_day: Number(next) as WeekStartDay })}
              options={DAYS.map((day) => ({
                value: String(day),
                label: dayName(day, i18n.language),
              }))}
              labels={{ empty: t('edit.notSet') }}
            />
            {'week_start_day' in changes ? (
              <WeekChange user={user} day={draft.week_start_day} />
            ) : null}
          </>
        ),
      }}
    />
  );
}
