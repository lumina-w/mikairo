import { IconBadge } from '@/shared/ui/atoms/icon-badge';
import { useQueryClient } from '@tanstack/react-query';
import { Lock } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate } from 'react-router';
import { UNAUTHORIZED_EVENT, apiEvents } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import { Button } from '@/shared/ui/atoms/button';
import { Dialog } from '@/shared/ui/organisms/dialog';

/**
 * Session expired (16b). The server cache is cleared; the outbox stays on the
 * device, owned by the same account, and syncs after signing in again (a
 * different account wipes it).
 */
export function SessionExpired() {
  const { t } = useTranslation('errors');
  const client = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onUnauthorized = () => {
      if (client.getQueryData(queryKeys.me.detail())) setOpen(true);
    };
    apiEvents.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => apiEvents.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [client]);

  return (
    <Dialog
      kind="alert"
      open={open}
      onClose={() => undefined}
      title={t('sessionExpired.title')}
      description={t('sessionExpired.body')}
      icon={
        <IconBadge>
          <Lock size={20} strokeWidth={1.75} aria-hidden="true" />
        </IconBadge>
      }
      footer={
        <Button
          onClick={() => {
            setOpen(false);
            client.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
            client.removeQueries({ queryKey: queryKeys.me.all });
            void navigate(`/login?next=${encodeURIComponent(location.pathname)}`);
          }}
        >
          {t('sessionExpired.cta')}
        </Button>
      }
    />
  );
}
