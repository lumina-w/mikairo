import {
  Button,
  type ButtonDisabledProps,
  ListRow,
  ListSection,
  PageLoading,
  Stack,
  Text,
  toast,
} from '@mikairo/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LogOut, MonitorSmartphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { allauth } from '@/features/auth/allauth';
import { deviceName } from '@/features/settings/device-name';
import { queryKeys } from '@/shared/api/query-keys';
import { useOnline } from '@/shared/hooks/use-online';
import { formatInstant } from '@/shared/lib/dates';

interface AuthSession {
  id: number | string;
  user_agent?: string;
  ip?: string;
  created_at?: number;
  last_seen_at?: number;
  is_current?: boolean;
}

/**
 * The devices of Settings › Security (flow 04, decision 7): the open sessions of allauth with their device and
 * last activity, "Sign out" on each other device and "Sign out on the other devices".
 */
export function SettingsSessions() {
  const { t, i18n } = useTranslation(['settings', 'common']);
  const me = useMe();
  const online = useOnline();
  const client = useQueryClient();
  const sessions = useQuery({
    queryKey: queryKeys.auth.sessions(),
    queryFn: async () =>
      (
        (await allauth('GET', '/auth/browser/v1/auth/sessions')).envelope as unknown as {
          data?: AuthSession[];
        }
      ).data ?? [],
  });
  const end = useMutation({
    mutationFn: (ids: (number | string)[]) =>
      allauth('DELETE', '/auth/browser/v1/auth/sessions', { sessions: ids }),
    onSuccess: (_result, ids) => {
      toast(ids.length > 1 ? t('sessions.ended') : t('edit.sessionEnded'));
      return client.invalidateQueries({ queryKey: queryKeys.auth.sessions() });
    },
  });
  if (sessions.isPending) return <PageLoading label={t('sessions.title')} />;
  const list = sessions.data ?? [];
  const others = list.filter((session) => !session.is_current);
  const when = (seconds?: number) =>
    seconds
      ? formatInstant(
          new Date(seconds * 1000).toISOString(),
          me.data?.timezone ?? 'UTC',
          i18n.language,
          { dateStyle: 'medium', timeStyle: 'short' },
        )
      : '';
  const offline: ButtonDisabledProps = online
    ? {}
    : { disabled: true, disabledReason: t('common:onlineOnly') };
  return (
    <Stack gap={6}>
      <ListSection headingLevel="h3" title={t('sessions.title')} footer={t('sessions.help')}>
        {list.map((session) => {
          const name = session.user_agent ? deviceName(session.user_agent) : t('sessions.unknown');
          const lastSeen = session.last_seen_at
            ? t('sessions.lastSeen', { time: when(session.last_seen_at) })
            : undefined;
          return session.is_current ? (
            <ListRow
              key={session.id}
              as="li"
              divider
              icon={MonitorSmartphone}
              title={t('sessions.current')}
              description={name}
            />
          ) : (
            <ListRow
              key={session.id}
              as="li"
              divider
              icon={MonitorSmartphone}
              title={name}
              description={lastSeen}
              control="button"
              action={
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={t('edit.signOutDevice', { device: name })}
                  {...(end.isPending &&
                  end.variables.length === 1 &&
                  end.variables[0] === session.id
                    ? { loading: true, loadingReason: t('edit.signingOut') }
                    : offline)}
                  onClick={() => end.mutate([session.id])}
                >
                  {t('profile.signOut')}
                </Button>
              }
            />
          );
        })}
      </ListSection>
      {others.length > 1 ? (
        <Button
          variant="primary"
          icon={LogOut}
          {...(end.isPending && end.variables.length > 1
            ? { loading: true, loadingReason: t('edit.signingOut') }
            : offline)}
          onClick={() => end.mutate(others.map((session) => session.id))}
        >
          {t('sessions.endOthers')}
        </Button>
      ) : others.length === 0 ? (
        <Text as="p" variant="bodySm" tone="muted">
          {t('sessions.empty')}
        </Text>
      ) : null}
    </Stack>
  );
}
