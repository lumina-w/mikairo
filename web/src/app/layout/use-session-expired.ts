import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { UNAUTHORIZED_EVENT, apiEvents } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';

/**
 * Whether the server ended the session of a signed-in screen (16b), and the way back to the sign
 * in. The server cache is cleared; the outbox stays on the device, owned by the same account, and
 * syncs after signing in again (a different account wipes it).
 */
export function useSessionExpired() {
  const client = useQueryClient();
  const navigate = useNavigate();
  const location = useLocation();
  const [expired, setExpired] = useState(false);

  useEffect(() => {
    const onUnauthorized = () => {
      if (client.getQueryData(queryKeys.me.detail())) setExpired(true);
    };
    apiEvents.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => apiEvents.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, [client]);

  const signIn = useCallback(() => {
    setExpired(false);
    client.removeQueries({ predicate: (query) => query.queryKey[0] !== 'me' });
    client.removeQueries({ queryKey: queryKeys.me.all });
    void navigate(`/login?next=${encodeURIComponent(location.pathname + location.search)}`);
  }, [client, navigate, location.pathname, location.search]);

  return { expired, signIn };
}
