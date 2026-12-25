import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/app';
import { meQueryOptions } from '@/features/account/use-me';
import { listenForInstallPrompt } from '@/features/pwa/install-prompt';
import { createRouter } from '@/app/routing/router';
import { applyTheme, storedTheme } from '@/app/theme';
import { createQueryClient } from '@/shared/api/query-client';
import { initI18n } from '@/shared/i18n/i18n';
import { warmQueryPersister } from '@/shared/offline/query-persister';
import '@/app/styles/app.css';

async function bootstrap(): Promise<void> {
  // Static check on the build-time value so production builds drop the mocks entirely.
  if (import.meta.env.VITE_MOCKS) {
    const { startMocks } = await import('@/mocks/browser');
    await startMocks();
  }
  applyTheme(storedTheme());
  // The browser's install prompt fires once, often before Today mounts (flow 20).
  listenForInstallPrompt();
  // The session check, the local database and the first route's chunk all start
  // now, in parallel, instead of one after another once React renders.
  const queryClient = createQueryClient();
  queryClient.query(meQueryOptions()).catch(() => undefined);
  warmQueryPersister();
  const router = createRouter();
  await initI18n();
  const container = document.getElementById('root');
  if (!container) throw new Error('Root element not found');
  createRoot(container).render(
    <StrictMode>
      <App router={router} queryClient={queryClient} />
    </StrictMode>,
  );
}

void bootstrap();
