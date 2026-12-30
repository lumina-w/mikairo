import { PartsProvider } from '@mikairo/ui';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import type { QueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { setGlobalErrorHandler } from '@/shared/api/query-client';
import { describeError } from '@/shared/api/describe-error';
import { isApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';
import {
  PERSIST_BUSTER,
  PERSIST_MAX_AGE_MS,
  queryPersister,
  shouldPersistQuery,
} from '@/shared/offline/query-persister';
import { usePartsWords } from '@/shared/i18n/use-parts-words';
import { shellAlert } from '@/app/layout/shell-alert';

/** Server state (persisted to IndexedDB for offline starts) and the global error policy. */
export function Providers({ client, children }: { client: QueryClient; children: ReactNode }) {
  const { t } = useTranslation('common');
  const parts = usePartsWords();

  useEffect(() => {
    setGlobalErrorHandler((error) => {
      if (!isApiError(error)) return;
      if (error.status === 429) {
        const seconds = error.retryAfterSeconds;
        const body = describeError(error);
        shellAlert.show({
          key: 'rateLimited',
          title: t('shellAlert.rateLimitedTitle'),
          body,
          actionLabel: t('shellAlert.tryAgain'),
          onAction: () => void client.refetchQueries({ type: 'active' }),
          ...(seconds ? { availableAt: Date.now() + seconds * 1000, waitReason: body } : {}),
        });
      }
    });
    // The rate limit is over once a request goes through again.
    const clearOnSuccess = (event: { type: string; action?: { type: string } }) => {
      if (event.type === 'updated' && event.action?.type === 'success')
        shellAlert.clear('rateLimited');
    };
    const stopQueries = client.getQueryCache().subscribe(clearOnSuccess);
    const stopMutations = client.getMutationCache().subscribe(clearOnSuccess);
    return () => {
      stopQueries();
      stopMutations();
    };
  }, [client, t]);

  return (
    <PersistQueryClientProvider
      client={client}
      persistOptions={{
        persister: queryPersister,
        maxAge: PERSIST_MAX_AGE_MS,
        buster: PERSIST_BUSTER,
        dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
      }}
      // A restored account may be one the server signed out since: check it again at once.
      onSuccess={() => client.invalidateQueries({ queryKey: queryKeys.me.detail() })}
    >
      <PartsProvider words={parts}>{children}</PartsProvider>
    </PersistQueryClientProvider>
  );
}
