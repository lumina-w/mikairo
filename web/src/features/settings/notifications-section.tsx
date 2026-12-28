import { Banner, Button, Card, Illustration, ListRow, ListSection, Stack, Text } from '@mikairo/ui';
import { useMutation } from '@tanstack/react-query';
import { useLiveQuery } from 'dexie-react-hooks';
import { Bell, Pencil, RotateCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type User, useMe, useUpdateMe } from '@/features/account/use-me';
import {
  type AlertPreference,
  alertEnabled,
  permissionState,
  REPORT_ALERT_HOUR,
} from '@/features/notifications/local-notifications';
import { SettingsSection } from '@/features/settings/settings-section';
import { SettingsTab } from '@/features/settings/settings-tab';
import { api, unwrap } from '@/shared/api/client';
import { describeError } from '@/shared/api/describe-error';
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

/**
 * The habit reminders and the two device alerts, read in the tab and saved together from the form. The alerts are account
 * preferences (`PATCH /me`), fired locally on each device; the permission belongs to the browser,
 * so it is asked for in the tab.
 */
function Notifications({ user }: { user: User }) {
  const { t, i18n } = useTranslation(['settings', 'common']);
  const updateMe = useUpdateMe();
  const [permission, setPermission] = useState(permissionState());
  const [editing, setEditing] = useState(false);
  // Only what the person turned on or off, by reminder id or alert.
  const [changed, setChanged] = useState<Record<string, boolean>>({});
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
  const rows = reminders.map((reminder) => ({
    key: reminder.id,
    saved: reminder.enabled,
    title: habits.find((habit) => habit.id === reminder.habit)?.title ?? '',
    time: reminder.local_time.slice(0, 5),
  }));
  const isOn = (key: string, saved: boolean) => changed[key] ?? saved;
  const toggle = (key: string, saved: boolean) => (on: boolean) =>
    setChanged((current) => {
      const others = Object.entries(current).filter(([other]) => other !== key);
      return Object.fromEntries(on === saved ? others : [...others, [key, on]]);
    });

  const save = useMutation({
    mutationFn: async () => {
      for (const { key } of rows) {
        const enabled = changed[key];
        if (enabled === undefined) continue;
        const reminder = await unwrap(
          api.PATCH('/reminders/{id}', { params: { path: { id: key } }, body: { enabled } }),
        );
        await db.reminders.put(reminder);
      }
      const preferences = Object.fromEntries(
        alerts.filter(({ key }) => key in changed).map(({ key }) => [key, changed[key]]),
      );
      if (Object.keys(preferences).length) await updateMe.mutateAsync(preferences);
    },
  });
  const onOff = (on: boolean) => t(on ? 'notifications.on' : 'notifications.off');

  const form = (
    <SettingsSection
      formOnly
      title={t('edit.notificationsTitle')}
      description={t('notifications.synced')}
      onClose={() => setEditing(false)}
      banner={
        save.isError ? (
          <Banner
            tone="error"
            title={t('edit.failedTitle')}
            action={null}
            dismissLabel={t('edit.dismiss')}
            onDismiss={save.reset}
          >
            {describeError(save.error)}
          </Banner>
        ) : null
      }
      form={{
        title: t('edit.notificationsTitle'),
        dirty: Object.keys(changed).length > 0,
        saving: save.isPending,
        onReset: () => {
          setChanged({});
          save.reset();
        },
        onSave: (done) => save.mutate(undefined, { onSuccess: done }),
        children: (
          <>
            <ListSection headingLevel="h3" title={t('notifications.reminders')}>
              {rows.length === 0 ? (
                <ListRow as="li" title={t('notifications.noReminders')} />
              ) : (
                rows.map((row) => (
                  <ListRow
                    key={row.key}
                    as="li"
                    divider
                    title={row.title}
                    description={row.time}
                    control="switch"
                    checked={isOn(row.key, row.saved)}
                    onCheckedChange={toggle(row.key, row.saved)}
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
                  control="switch"
                  checked={isOn(key, alertEnabled(user, key))}
                  onCheckedChange={toggle(key, alertEnabled(user, key))}
                />
              ))}
            </ListSection>
          </>
        ),
      }}
    />
  );

  return (
    <SettingsTab
      title={t('sections.notifications')}
      description={t('page.notifications')}
      action={
        <Button type="button" variant="secondary" icon={Pencil} onClick={() => setEditing(true)}>
          {t('edit.edit')}
        </Button>
      }
    >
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
      <ListSection headingLevel="h3" title={t('notifications.reminders')}>
        {rows.length === 0 ? (
          <ListRow as="li" title={t('notifications.noReminders')} />
        ) : (
          rows.map((row) => (
            <ListRow
              key={row.key}
              as="li"
              divider
              title={row.title}
              description={row.time}
              value={onOff(row.saved)}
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
            value={onOff(alertEnabled(user, key))}
          />
        ))}
      </ListSection>
      {editing ? form : null}
    </SettingsTab>
  );
}
