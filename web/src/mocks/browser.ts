import { setupWorker } from 'msw/browser';
import { activeHandlers } from '@/mocks/handlers';

/** Starts the MSW worker in the browser for the modules listed in VITE_MOCKS. */
export async function startMocks(): Promise<void> {
  const worker = setupWorker(...activeHandlers());
  await worker.start({ onUnhandledFrame: 'bypass', quiet: true });
}
