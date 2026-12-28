import {
  Banner,
  Button,
  CategoryDot,
  ConfirmDialog,
  FeatureList,
  ListRow,
  ListSection,
  PageLoading,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { useLiveQuery } from 'dexie-react-hooks';
import { CalendarDays, LineChart, RefreshCw, Timer, Unplug } from 'lucide-react';
import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { busy } from '@/features/auth/field-copy';
import { useMe } from '@/features/account/use-me';
import { CalendarConnectResult } from '@/features/integrations/calendar-connect-result';
import {
  type CalendarSource,
  useCalendarIntegration,
  useCalendarSources,
  useConnectGoogleCalendar,
  useDisconnectGoogleCalendar,
  useSyncCalendar,
  useUpdateCalendarSource,
} from '@/features/integrations/use-calendar';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant } from '@/shared/lib/dates';
import { db } from '@/shared/offline/db';

/** "Sincronizar ahora" waits a minute after each use (flow 12, step 5). */
const SYNC_COOLDOWN_MS = 60_000;

/** Titles of the active calendar habits by the calendar their series belongs to. */
function useLinkedHabits(): ReadonlyMap<string, string[]> {
  return useLiveQuery(
    async () => {
      const byCalendar = new Map<string, string[]>();
      const habits = await db.habits
        .filter((habit) => habit.status === 'active' && habit.link_type === 'calendar')
        .toArray();
      for (const habit of habits) {
        const calendar = habit.calendar_series_detail?.source_name;
        if (!calendar) continue;
        byCalendar.set(calendar, [...(byCalendar.get(calendar) ?? []), habit.title]);
      }
      return byCalendar;
    },
    [],
    new Map<string, string[]>(),
  );
}

/**
 * Google Calendar settings (flow 12): the value points and Connect, or the account, the
 * calendars that count, the sync and Disconnect. Excluding a calendar with linked habits and
 * disconnecting ask first and name those habits. Everything here needs the network.
 */
export function SettingsCalendar() {
  const { t, i18n } = useTranslation(['settings', 'common']);
  const online = useOnline();
  const me = useMe();
  const integration = useCalendarIntegration({ enabled: online });
  const connected = integration.data?.connected === true;
  const sources = useCalendarSources(connected && online);
  const connect = useConnectGoogleCalendar('settings');
  const disconnect = useDisconnectGoogleCalendar();
  const sync = useSyncCalendar();
  const update = useUpdateCalendarSource();
  const linked = useLinkedHabits();
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);
  const [excluding, setExcluding] = useState<CalendarSource | null>(null);
  const [syncedAt, setSyncedAt] = useState<number | null>(null);

  // The cooldown ends on its own a minute after the last manual sync.
  useEffect(() => {
    if (syncedAt === null) return;
    const left = syncedAt + SYNC_COOLDOWN_MS - Date.now();
    const timer = window.setTimeout(() => setSyncedAt(null), Math.max(0, left));
    return () => window.clearTimeout(timer);
  }, [syncedAt]);

  if (!online) {
    return (
      <Banner
        tone="info"
        title={t('calendar.title')}
        dismissLabel={t('calendar.dismiss')}
        action={null}
      >
        {t('common:onlineOnly')}
      </Banner>
    );
  }
  if (integration.isPending) return <PageLoading label={t('calendar.title')} />;
  const connection = integration.data?.connection;

  if (!connected || !connection) {
    return (
      <Stack gap={6}>
        <CalendarConnectResult returnTo="settings" />
        <Stack gap={2}>
          <Text as="h3" variant="heading3">
            {t('calendar.title')}
          </Text>
          <Text tone="muted">{t('calendar.connectHelp')}</Text>
        </Stack>
        <FeatureList
          items={[
            {
              icon: CalendarDays,
              title: t('calendar.points.point1Title'),
              description: t('calendar.points.point1Body'),
            },
            {
              icon: Timer,
              title: t('calendar.points.point2Title'),
              description: t('calendar.points.point2Body'),
            },
            {
              icon: LineChart,
              title: t('calendar.points.point3Title'),
              description: t('calendar.points.point3Body'),
            },
          ]}
        />
        {connect.isError ? (
          <Banner
            tone="error"
            title={t('calendar.connectFailedTitle')}
            dismissLabel={t('calendar.dismiss')}
            action={null}
          >
            {t('calendar.connectError')}
          </Banner>
        ) : null}
        <Button
          variant="primary"
          icon={CalendarDays}
          onClick={() => connect.mutate()}
          {...busy(connect.isPending, t('calendar.connecting'))}
        >
          {t('calendar.connect')}
        </Button>
      </Stack>
    );
  }

  const lastSync = connection.last_synced_at
    ? formatInstant(connection.last_synced_at, me.data?.timezone ?? 'UTC', i18n.language, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : t('calendar.never');
  const allLinked = [...linked.values()].flat();
  const coolingDown = syncedAt !== null;
  const syncBlock = sync.isPending
    ? { loading: true as const, loadingReason: t('calendar.syncing') }
    : coolingDown
      ? { disabled: true as const, disabledReason: t('calendar.syncCooldown') }
      : {};

  const setIncluded = (source: CalendarSource, included: boolean) => {
    if (!included && (linked.get(source.name)?.length ?? 0) > 0) {
      setExcluding(source);
      return;
    }
    update.mutate({ id: source.id, included });
  };

  return (
    <Stack gap={6}>
      <CalendarConnectResult returnTo="settings" />
      {connection.status !== 'active' ? (
        <Banner
          tone="warning"
          title={t(`calendar.status.${connection.status}`)}
          dismissLabel={t('calendar.dismiss')}
          action={
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={() => connect.mutate()}
              {...busy(connect.isPending, t('calendar.connecting'))}
            >
              {t('calendar.reconnect')}
            </Button>
          }
        >
          {t(`calendar.statusBody.${connection.status}`)}
        </Banner>
      ) : null}
      <ListSection headingLevel="h3" title={t('calendar.account')}>
        <ListRow
          as="li"
          icon={CalendarDays}
          title={connection.account_email}
          description={t('calendar.readOnly')}
          value={t(`calendar.status.${connection.status}`)}
        />
      </ListSection>
      <ListSection
        headingLevel="h3"
        title={t('calendar.included')}
        footer={t('calendar.includedHelp')}
      >
        {(sources.data ?? []).map((source) => (
          <ListRow
            as="li"
            key={source.id}
            divider
            leading={
              source.color ? <CategoryDot hex={source.color} /> : <CategoryDot color="slate" />
            }
            title={source.name}
            description={
              source.included
                ? `${t('calendar.eventsThisWeek', { count: source.events_this_week })} · ${t('calendar.linkedHabits', { count: source.linked_habits })}`
                : t('calendar.linkedHabits', { count: source.linked_habits })
            }
            control="switch"
            checked={source.included}
            onCheckedChange={(included) => setIncluded(source, included)}
          />
        ))}
      </ListSection>
      <ListSection headingLevel="h3" title={t('calendar.sync')}>
        <ListRow as="li" title={t('calendar.lastSync')} value={lastSync} />
        <ListRow
          as="li"
          divider
          title={t('calendar.syncNow')}
          description={t('calendar.syncNowHelp')}
          control="button"
          action={
            <Button
              variant="secondary"
              size="sm"
              icon={RefreshCw}
              onClick={() =>
                void sync.mutateAsync().then(() => {
                  setSyncedAt(Date.now());
                  toast(t('calendar.synced'), { tone: 'info' });
                })
              }
              {...syncBlock}
            >
              {t('calendar.syncBtn')}
            </Button>
          }
        />
      </ListSection>
      <Stack gap={2}>
        <Button variant="danger" icon={Unplug} onClick={() => setConfirmDisconnect(true)}>
          {t('calendar.disconnect')}
        </Button>
        <Text variant="caption" tone="muted">
          {t('calendar.disconnectHelp')}
        </Text>
      </Stack>
      {createPortal(
        <>
          <ConfirmDialog
            open={confirmDisconnect}
            tone="destructive"
            icon={Unplug}
            title={t('calendar.disconnect')}
            confirmIcon={Unplug}
            confirmLabel={t('calendar.disconnectConfirm')}
            cancelLabel={t('calendar.cancel')}
            closeLabel={t('calendar.close')}
            {...busy(disconnect.isPending, t('calendar.disconnecting'))}
            onCancel={() => setConfirmDisconnect(false)}
            onConfirm={() =>
              void disconnect.mutateAsync().then(() => {
                setConfirmDisconnect(false);
                toast(t('calendar.disconnected'));
              })
            }
          >
            {allLinked.length > 0
              ? t('calendar.disconnectLinked', { habits: allLinked.join(', ') })
              : t('calendar.disconnectHelp')}
          </ConfirmDialog>
          <ConfirmDialog
            open={excluding !== null}
            icon={CalendarDays}
            title={t('calendar.excludeTitle', { calendar: excluding?.name ?? '' })}
            confirmIcon={CalendarDays}
            confirmLabel={t('calendar.excludeConfirm')}
            cancelLabel={t('calendar.cancel')}
            closeLabel={t('calendar.close')}
            {...busy(update.isPending, t('calendar.saving'))}
            onCancel={() => setExcluding(null)}
            onConfirm={() => {
              if (!excluding) return;
              void update
                .mutateAsync({ id: excluding.id, included: false })
                .then(() => setExcluding(null));
            }}
          >
            {t('calendar.excludeBody', {
              habits: (excluding ? (linked.get(excluding.name) ?? []) : []).join(', '),
            })}
          </ConfirmDialog>
        </>,
        document.body,
      )}
    </Stack>
  );
}
