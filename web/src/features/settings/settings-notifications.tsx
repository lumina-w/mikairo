import { SupportingText } from '@/shared/ui/atoms/supporting-text';
import { Stack } from '@/shared/ui/atoms/stack';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { useMe, useUpdateMe } from '@/features/account/use-me';
import {
  WEEKLY_REPORT_ALERT_HOUR,
  alertEnabled,
  permissionState,
  type AlertPreference,
} from '@/features/notifications/local-notifications';
import { useOnline } from '@/shared/hooks/use-online';
import { NoticesSection } from '@/features/notifications/notices-section';
import { api, unwrap } from '@/shared/api/client';
import { db } from '@/shared/offline/db';
import { Switch } from '@/shared/ui/atoms/switch';
import { NotificationsBlockedCard } from '@/shared/ui/organisms/notifications-blocked-card';
import { Banner } from '@/shared/ui/molecules/banner';
import { ListRow, ListSection } from '@/shared/ui/molecules/list-row';

/**
 * Notifications (15c, 15d): permission request or blocked instructions,
 * reminder toggles and the two device alerts. The alerts are account
 * preferences (`PATCH /me`, online), fired locally on each device.
 */
export function SettingsNotifications() {
  const { t, i18n } = useTranslation('settings');
  const online = useOnline();
  const me = useMe();
  const updateMe = useUpdateMe();
  const [permission, setPermission] = useState(permissionState());
  const reminders = useLiveQuery(() => db.reminders.toArray(), [], []);
  const habits = useLiveQuery(() => db.habits.toArray(), [], []);
  const weekdays = t('common:weekdays.long', { returnObjects: true }) as string[];
  const reportWhen = t('notifications.weeklyReportWhen', {
    day: weekdays[me.data?.week_start_day ?? 0] ?? '',
    time: new Intl.DateTimeFormat(i18n.language, { hour: 'numeric', minute: '2-digit' }).format(
      new Date(2000, 0, 3, WEEKLY_REPORT_ALERT_HOUR, 0),
    ),
  });
  const alerts: { key: AlertPreference; title: string; subtitle?: string }[] = [
    { key: 'notify_focus_phase_end', title: t('notifications.phaseEnd') },
    { key: 'notify_weekly_report', title: t('notifications.weeklyReport'), subtitle: reportWhen },
  ];
  const toggleReminder = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      unwrap(api.PATCH('/reminders/{id}', { params: { path: { id } }, body: { enabled } })),
    onSuccess: (reminder) => db.reminders.put(reminder),
  });

  const titleOf = (habitId: string) => habits.find((h) => h.id === habitId)?.title ?? '';
  const steps = t('notifications.blockedSteps', { returnObjects: true }) as string[];

  return (
    <Stack gap="6">
      <NoticesSection />
      {permission === 'default' ? (
        <Banner
          variant="info"
          title={t('notifications.askTitle')}
          action={{
            label: t('notifications.allow'),
            onClick: () => void Notification.requestPermission().then(setPermission),
          }}
        >
          {t('notifications.askBody')}
        </Banner>
      ) : null}
      {permission === 'denied' ? (
        <NotificationsBlockedCard
          title={t('notifications.blockedTitle')}
          body={t('notifications.blockedBody')}
          steps={steps}
          reloadLabel={t('common:actions.reload')}
          onReload={() => window.location.reload()}
        />
      ) : null}
      <SupportingText size="xs">{t('notifications.iosNote')}</SupportingText>
      <ListSection
        title={t('notifications.reminders')}
        footer={permission === 'denied' ? t('notifications.remindersKept') : undefined}
      >
        {reminders.length === 0 ? <ListRow title={t('notifications.noReminders')} /> : null}
        {reminders.map((reminder) => (
          <ListRow
            key={reminder.id}
            title={titleOf(reminder.habit)}
            subtitle={reminder.local_time.slice(0, 5)}
            trailing={
              <Switch
                aria-label={`${titleOf(reminder.habit)} ${reminder.local_time.slice(0, 5)}`}
                checked={reminder.enabled}
                onCheckedChange={(enabled) => toggleReminder.mutate({ id: reminder.id, enabled })}
              />
            }
          />
        ))}
      </ListSection>
      <ListSection
        title={t('notifications.sessionsAndReport')}
        footer={online ? t('notifications.synced') : t('common:onlineOnly')}
      >
        {alerts.map(({ key, title, subtitle }) => (
          <ListRow
            key={key}
            title={title}
            subtitle={subtitle}
            trailing={
              <Switch
                aria-label={title}
                checked={alertEnabled(me.data, key)}
                disabled={!online || !me.data}
                onCheckedChange={(enabled) => updateMe.mutate({ [key]: enabled })}
              />
            }
          />
        ))}
      </ListSection>
    </Stack>
  );
}
