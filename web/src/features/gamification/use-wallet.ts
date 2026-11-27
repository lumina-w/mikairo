import { useQuery } from '@tanstack/react-query';
import { api, unwrap } from '@/shared/api/client';
import { queryKeys } from '@/shared/api/query-keys';
import type { components } from '@/shared/api/schema.gen';

export type Wallet = components['schemas']['Wallet'];

/** Coin balance, available streak freezes and the server-configured coin values (R18, R19). */
export function useWallet(options: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: queryKeys.wallet.detail(),
    queryFn: () => unwrap(api.GET('/wallet')),
    enabled: options.enabled ?? true,
  });
}
