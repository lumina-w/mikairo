import { SupportingText } from '@/shared/ui/atoms/supporting-text';
import { Stack } from '@/shared/ui/atoms/stack';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MonitorSmartphone } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useMe } from '@/features/account/use-me';
import { allauth } from '@/features/auth/allauth';
import { queryKeys } from '@/shared/api/query-keys';
import { formatInstant } from '@/shared/lib/dates';
import { Button } from '@/shared/ui/atoms/button';
import { ListRow, ListSection } from '@/shared/ui/molecules/list-row';
import { toast } from '@/shared/ui/organisms/toast-store';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';

interface AuthSession {
  id: number | string;
  user_agent?: string;
  ip?: string;
  created_at?: number;
  last_seen_at?: number;
  is_current?: boolean;
}

/**
 * Active sessions (allauth `auth/sessions`), composed from ListSection and
 * Button: list the open sessions and sign out everywhere else.
 */
export function SettingsSessions() {
  const { t, i18n } = useTranslation('settings');
  const me = useMe();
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
  const endOthers = useMutation({
    mutationFn: (ids: (number | string)[]) =>
      allauth('DELETE', '/auth/browser/v1/auth/sessions', { sessions: ids }),
    onSuccess: () => {
      toast.success(t('sessions.ended'));
      return client.invalidateQueries({ queryKey: queryKeys.auth.sessions() });
    },
  });
  if (sessions.isPending) return <PageSkeleton />;
  const list = sessions.data ?? [];
  const others = list.filter((s) => !s.is_current);
  const when = (seconds?: number) =>
    seconds
      ? formatInstant(
          new Date(seconds * 1000).toISOString(),
          me.data?.timezone ?? 'UTC',
          i18n.language,
          { dateStyle: 'medium', timeStyle: 'short' },
        )
      : '';
  return (
    <Stack gap="6">
      <ListSection title={t('sessions.title')} footer={t('sessions.help')}>
        {list.map((session) => (
          <ListRow
            key={session.id}
            icon={<MonitorSmartphone size={18} strokeWidth={1.75} aria-hidden="true" />}
            title={
              session.is_current
                ? t('sessions.current')
                : (session.user_agent ?? t('sessions.unknown'))
            }
            subtitle={
              session.last_seen_at
                ? t('sessions.lastSeen', { time: when(session.last_seen_at) })
                : undefined
            }
          />
        ))}
      </ListSection>
      {others.length > 0 ? (
        <Button
          variant="dangerGhost"
          loading={endOthers.isPending}
          onClick={() => endOthers.mutate(others.map((s) => s.id))}
        >
          {t('sessions.endOthers')}
        </Button>
      ) : (
        <SupportingText size="sm">{t('sessions.empty')}</SupportingText>
      )}
    </Stack>
  );
}
