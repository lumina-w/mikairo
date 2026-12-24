import {
  Banner,
  Button,
  Card,
  Illustration,
  ListRow,
  ListSection,
  Stack,
  Switch,
  Text,
} from '@mikairo/ui';
import { Bell, RotateCw } from 'lucide-react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useMutation } from '@tanstack/react-query';
import { useMe, useUpdateMe } from '@/features/account/use-me';
import {
  REPORT_ALERT_HOUR,
  alertEnabled,
  permissionState,
  type AlertPreference,
} from '@/features/notifications/local-notifications';
import { useOnline } from '@/shared/hooks/use-online';
import { NoticesSection } from '@/features/notifications/notices-section';
import { api, unwrap } from '@/shared/api/client';
import { db } from '@/shared/offline/db';

/**
 * Notifications (15c, 15d): permission request or blocked instructions,
 * reminder toggles and the two device alerts. The alerts are account
 * preferences (`PATCH /me`, online), fired locally on each device.
 */
export function SettingsNotifications() {
  const { t, i18n } = useTranslation(['settings', 'common']);
  const online = useOnline();
  const me = useMe();
  const updateMe = useUpdateMe();
  const [permission, setPermission] = useState(permissionState());
  const reminders = useLiveQuery(() => db.reminders.toArray(), [], []);
  const habits = useLiveQuery(() => db.habits.toArray(), [], []);
  const reportWhen = t('notifications.reportsWhen', {
    time: new Intl.DateTimeFormat(i18n.language, { hour: 'numeric', minute: '2-digit' }).format(
      new Date(2000, 0, 3, REPORT_ALERT_HOUR, 0),
    ),
  });
  const alerts: { key: AlertPreference; title: string; subtitle?: string }[] = [
    { key: 'notify_focus_phase_end', title: t('notifications.phaseEnd') },
    { key: 'notify_reports', title: t('notifications.reports'), subtitle: reportWhen },
  ];
  const toggleReminder = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      unwrap(api.PATCH('/reminders/{id}', { params: { path: { id } }, body: { enabled } })),
    onSuccess: (reminder) => db.reminders.put(reminder),
  });

  const titleOf = (habitId: string) => habits.find((h) => h.id === habitId)?.title ?? '';
  const steps = t('notifications.blockedSteps', { returnObjects: true }) as string[];
  const alertLock = !online
    ? ({ disabled: true, disabledReason: t('common:onlineOnly') } as const)
    : !me.data
      ? ({ disabled: true, disabledReason: t('common:a11y.loading') } as const)
      : {};

  return (
    <Stack gap={6}>
      <NoticesSection />
      {permission === 'default' ? (
        <Banner
          tone="info"
          title={t('notifications.askTitle')}
          action={
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={Bell}
              onClick={() => void Notification.requestPermission().then(setPermission)}
            >
              {t('notifications.allow')}
            </Button>
          }
        >
          {t('notifications.askBody')}
        </Banner>
      ) : null}
      {permission === 'denied' ? (
        <Card as="section" aria-labelledby="notifications-blocked">
          <Stack gap={3} align="start">
            <Illustration name="notifications-blocked" size="sm" />
            <Text as="h2" id="notifications-blocked" variant="title">
              {t('notifications.blockedTitle')}
            </Text>
            <Text as="p" variant="bodySm">
              {t('notifications.blockedBody')}
            </Text>
            <Stack as="ol" gap={1}>
              {steps.map((step) => (
                <Stack key={step} as="li">
                  <Text as="span" variant="bodySm">
                    {step}
                  </Text>
                </Stack>
              ))}
            </Stack>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              icon={RotateCw}
              onClick={() => window.location.reload()}
            >
              {t('common:actions.reload')}
            </Button>
          </Stack>
        </Card>
      ) : null}
      <Text as="p" variant="caption" tone="muted">
        {t('notifications.iosNote')}
      </Text>
      <ListSection
        title={t('notifications.reminders')}
        footer={permission === 'denied' ? t('notifications.remindersKept') : undefined}
      >
        {reminders.length === 0 ? <ListRow as="li" title={t('notifications.noReminders')} /> : null}
        {reminders.map((reminder, index) => {
          const time = reminder.local_time.slice(0, 5);
          return (
            <ListRow
              key={reminder.id}
              as="li"
              divider={index > 0}
              title={titleOf(reminder.habit)}
              description={time}
              control="button"
              action={
                <Switch
                  label={`${titleOf(reminder.habit)} ${time}`}
                  hideLabel
                  checked={reminder.enabled}
                  onCheckedChange={(enabled) => toggleReminder.mutate({ id: reminder.id, enabled })}
                />
              }
            />
          );
        })}
      </ListSection>
      <ListSection
        title={t('notifications.sessionsAndReport')}
        footer={online ? t('notifications.synced') : t('common:onlineOnly')}
      >
        {alerts.map(({ key, title, subtitle }, index) => (
          <ListRow
            key={key}
            as="li"
            divider={index > 0}
            title={title}
            {...(subtitle ? { description: subtitle } : {})}
            control="button"
            action={
              <Switch
                label={title}
                hideLabel
                {...alertLock}
                checked={alertEnabled(me.data, key)}
                onCheckedChange={(enabled) => updateMe.mutate({ [key]: enabled })}
              />
            }
          />
        ))}
      </ListSection>
    </Stack>
  );
}
