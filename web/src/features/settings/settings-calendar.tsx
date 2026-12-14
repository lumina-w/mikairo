import { StatusText } from '@/shared/ui/atoms/status-text';
import { SupportingText } from '@/shared/ui/atoms/supporting-text';
import { Stack } from '@/shared/ui/atoms/stack';
import { CalendarDays } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router';
import { useMe } from '@/features/account/use-me';
import {
  useCalendarIntegration,
  useCalendarSources,
  useConnectGoogleCalendar,
  useDisconnectGoogleCalendar,
  useSyncCalendar,
  useUpdateCalendarSource,
} from '@/features/integrations/use-calendar';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant } from '@/shared/lib/dates';
import { Button } from '@/shared/ui/atoms/button';
import { CheckboxListRow } from '@/shared/ui/molecules/checkbox-list-row';
import { Banner } from '@/shared/ui/molecules/banner';
import { ListRow, ListSection } from '@/shared/ui/molecules/list-row';
import { ConfirmDialog } from '@/shared/ui/organisms/confirm-dialog';
import { IntegrationConnectCard } from '@/shared/ui/organisms/integration-connect-card';
import { toast } from '@/shared/ui/organisms/toast-store';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';

/** Google Calendar settings (15b): account, included calendars, sync and disconnect. Online only. */
export function SettingsCalendar() {
  const { t, i18n } = useTranslation(['settings', 'common']);
  const online = useOnline();
  const me = useMe();
  const [params, setParams] = useSearchParams();
  const integration = useCalendarIntegration();
  const connected = integration.data?.connected === true;
  const sources = useCalendarSources(connected);
  const connect = useConnectGoogleCalendar();
  const disconnect = useDisconnectGoogleCalendar();
  const sync = useSyncCalendar();
  const update = useUpdateCalendarSource();
  const [confirmDisconnect, setConfirmDisconnect] = useState(false);

  useEffect(() => {
    if (params.get('connected') !== '1') return;
    toast.success(t('calendar.connectedToast'));
    setParams({}, { replace: true });
  }, [params, setParams, t]);

  if (integration.isPending) return <PageSkeleton />;
  const connection = integration.data?.connection;
  const lastSync = connection?.last_synced_at
    ? formatInstant(connection.last_synced_at, me.data?.timezone ?? 'UTC', i18n.language, {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : t('calendar.never');

  if (!online) return <Banner variant="offline">{t('common:onlineOnly')}</Banner>;

  if (!connected || !connection) {
    return (
      <IntegrationConnectCard
        title={t('calendar.title')}
        description={t('calendar.connectHelp')}
        actionLabel={t('calendar.connect')}
        error={connect.isError ? t('onboarding:step3.connectError') : undefined}
        loading={connect.isPending}
        onConnect={() => connect.mutate()}
      />
    );
  }

  return (
    <Stack gap="6">
      {connection.status !== 'active' ? (
        <Banner
          variant="warning"
          action={{ label: t('calendar.reauthorize'), onClick: () => connect.mutate() }}
        >
          {t(`calendar.status.${connection.status}`)}
          {connection.last_error ? ` · ${connection.last_error}` : ''}
        </Banner>
      ) : null}
      <ListSection title={t('calendar.account')}>
        <ListRow
          icon={<CalendarDays size={18} strokeWidth={1.75} aria-hidden="true" />}
          title={connection.account_email}
          subtitle={t('calendar.readOnly')}
          trailing={<StatusText>{t(`calendar.status.${connection.status}`)}</StatusText>}
        />
      </ListSection>
      <ListSection title={t('calendar.included')} footer={t('calendar.includedHelp')}>
        {(sources.data ?? []).map((source) => (
          <CheckboxListRow
            key={source.id}
            title={source.name}
            subtitle={
              source.included
                ? `${t('calendar.eventsThisWeek', { count: source.events_this_week })} · ${t('calendar.linkedHabits', { count: source.linked_habits })}`
                : t('calendar.linkedHabits', { count: source.linked_habits })
            }
            checked={source.included}
            disabled={update.isPending}
            onChange={(included) => update.mutate({ id: source.id, included })}
          />
        ))}
      </ListSection>
      <ListSection title={t('calendar.sync')}>
        <ListRow title={t('calendar.lastSync')} value={lastSync} />
        <ListRow
          title={t('calendar.syncNow')}
          subtitle={t('calendar.syncNowHelp')}
          trailing={
            <Button
              size={40}
              variant="outline"
              loading={sync.isPending}
              onClick={() => void sync.mutateAsync().then(() => toast.info(t('calendar.synced')))}
            >
              {t('calendar.syncBtn')}
            </Button>
          }
        />
      </ListSection>
      <Stack gap="2">
        <Button variant="dangerGhost" onClick={() => setConfirmDisconnect(true)}>
          {t('calendar.disconnect')}
        </Button>
        <SupportingText size="xs">{t('calendar.disconnectHelp')}</SupportingText>
      </Stack>
      <ConfirmDialog
        open={confirmDisconnect}
        destructive
        title={t('calendar.disconnect')}
        body={t('calendar.disconnectHelp')}
        confirmLabel={t('calendar.disconnectConfirm')}
        loading={disconnect.isPending}
        onCancel={() => setConfirmDisconnect(false)}
        onConfirm={() => void disconnect.mutateAsync().then(() => setConfirmDisconnect(false))}
      />
    </Stack>
  );
}
