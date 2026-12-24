import { setupWorker } from 'msw/browser';
import { getResponse, isPassthroughResponse } from 'msw';
import { activeHandlers } from '@/mocks/handlers';

/**
 * Starts the mocks in the browser for the modules listed in VITE_MOCKS. The dev server runs them in
 * the MSW service worker. A production build with mocks (the offline end-to-end run against
 * `vite preview`) needs its scope for the Workbox service worker, so there the handlers answer
 * from a wrapped `fetch` instead and the app shell still comes from the Workbox precache.
 */
export async function startMocks(): Promise<void> {
  const handlers = activeHandlers();
  if (import.meta.env.PROD) {
    const network = window.fetch.bind(window);
    window.fetch = async (input, init) => {
      const request = new Request(input, init);
      const response = await getResponse(handlers, request.clone());
      if (!response || isPassthroughResponse(response)) return network(request);
      // `HttpResponse.error()` stands for a network failure, which fetch reports by rejecting.
      if (response.type === 'error') throw new TypeError('Failed to fetch');
      return response;
    };
    return;
  }
  const worker = setupWorker(...handlers);
  await worker.start({ onUnhandledFrame: 'bypass', quiet: true });
}
