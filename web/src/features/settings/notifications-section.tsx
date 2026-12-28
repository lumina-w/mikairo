import { Banner, Button, Card, Illustration, ListRow, ListSection, Stack, Text } from '@mikairo/ui';
import { useMutation } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bell, RotateCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type User, useMe, useUpdateMe } from '@/features/account/use-me';
import {
  type AlertPreference,
  alertEnabled,
  permissionState,
  REPORT_ALERT_HOUR,
} from '@/features/notifications/local-notifications';
import { SettingsTab } from '@/features/settings/settings-tab';
import { api, unwrap } from '@/shared/api/client';
import { describeError } from '@/shared/api/describe-error';
import { useOnline } from '@/shared/hooks/use-online';
import { db } from '@/shared/offline/db';

/** Settings › Notifications (15c, 15d). */
export function NotificationsTab() {
  const me = useMe();
  return me.data ? <Notifications user={me.data} /> : null;
}

/** How to lift the block of the browser, which the app cannot do by itself. */
function Blocked() {
  const { t } = useTranslation(['settings', 'common']);
  const steps = t('notifications.blockedSteps', { returnObjects: true }) as string[];
  return (
    <Card as="section" aria-labelledby="notifications-blocked">
      <Stack gap={3} align="start">
        <Illustration name="notifications-blocked" size="sm" />
        <Text as="h3" id="notifications-blocked" variant="title">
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
        <Text as="p" variant="caption" tone="muted">
          {t('notifications.remindersKept')}
        </Text>
        <Button
          type="button"
          variant="primary"
          size="sm"
          icon={RotateCw}
          onClick={() => window.location.reload()}
        >
          {t('common:actions.reload')}
        </Button>
      </Stack>
    </Card>
  );
}

interface Switched {
  key: string;
  kind: 'reminder' | 'alert';
  on: boolean;
}

/**
 * The habit reminders and the two device alerts, each a switch that saves at once and goes back
 * when it cannot be saved; offline they are only read. The alerts are account preferences
 * (`PATCH /me`), fired locally on each device; the permission belongs to the browser.
 */
function Notifications({ user }: { user: User }) {
  const { t, i18n } = useTranslation(['settings', 'common']);
  const online = useOnline();
  const updateMe = useUpdateMe();
  const [permission, setPermission] = useState(permissionState());
  const reminders = useLiveQuery(() => db.reminders.toArray(), [], []);
  const habits = useLiveQuery(() => db.habits.toArray(), [], []);
  const reportWhen = t('notifications.reportsWhen', {
    time: new Intl.DateTimeFormat(i18n.language, { hour: 'numeric', minute: '2-digit' }).format(
      new Date(2000, 0, 3, REPORT_ALERT_HOUR, 0),
    ),
  });
  const alerts: { key: AlertPreference; title: string; description?: string }[] = [
    { key: 'notify_focus_phase_end', title: t('notifications.phaseEnd') },
    { key: 'notify_reports', title: t('notifications.reports'), description: reportWhen },
  ];
  const save = useMutation({
    // One at a time: the answer of a `PATCH /me` carries every preference.
    scope: { id: 'settings-notifications' },
    mutationFn: async ({ key, kind, on }: Switched) => {
      if (kind === 'alert') {
        await updateMe.mutateAsync({ [key]: on });
        return;
      }
      const reminder = await unwrap(
        api.PATCH('/reminders/{id}', { params: { path: { id: key } }, body: { enabled: on } }),
      );
      await db.reminders.put(reminder);
    },
    onMutate: async ({ key, kind, on }) => {
      if (kind === 'reminder') await db.reminders.update(key, { enabled: on });
    },
    onError: async (_error, { key, kind, on }) => {
      if (kind === 'reminder') await db.reminders.update(key, { enabled: !on });
    },
  });
  const switchOf = (key: string, kind: Switched['kind'], checked: boolean) =>
    online
      ? ({
          control: 'switch',
          checked,
          onCheckedChange: (on: boolean) => save.mutate({ key, kind, on }),
        } as const)
      : { value: t(checked ? 'notifications.on' : 'notifications.off') };

  return (
    <SettingsTab title={t('sections.notifications')} description={t('page.notifications')}>
      {online ? null : (
        <Banner tone="warning" title={t('focus.offlineTitle')} action={null}>
          {t('common:onlineOnly')}
        </Banner>
      )}
      {save.isError ? (
        <Banner
          tone="error"
          title={t('edit.failedTitle')}
          action={null}
          dismissLabel={t('edit.dismiss')}
          onDismiss={save.reset}
        >
          {describeError(save.error)}
        </Banner>
      ) : null}
      {permission === 'default' ? (
        <Banner
          tone="info"
          title={t('notifications.askTitle')}
          action={
            <Button
              type="button"
              variant="primary"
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
      {permission === 'denied' ? <Blocked /> : null}
      <ListSection
        headingLevel="h3"
        title={t('notifications.reminders')}
        footer={t('notifications.synced')}
      >
        {reminders.length === 0 ? (
          <ListRow as="li" title={t('notifications.noReminders')} />
        ) : (
          reminders.map((reminder) => (
            <ListRow
              key={reminder.id}
              as="li"
              divider
              title={habits.find((habit) => habit.id === reminder.habit)?.title ?? ''}
              description={reminder.local_time.slice(0, 5)}
              {...switchOf(reminder.id, 'reminder', reminder.enabled)}
            />
          ))
        )}
      </ListSection>
      <ListSection
        headingLevel="h3"
        title={t('notifications.sessionsAndReport')}
        footer={t('notifications.iosNote')}
      >
        {alerts.map(({ key, title, description }) => (
          <ListRow
            key={key}
            as="li"
            divider
            title={title}
            description={description}
            {...switchOf(key, 'alert', alertEnabled(user, key))}
          />
        ))}
      </ListSection>
    </SettingsTab>
  );
}
