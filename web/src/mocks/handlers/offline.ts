import { http, HttpResponse } from 'msw';
import { env } from '@/app/env/env';

/** localStorage key that cuts the mocked API off, as a device with no connection sees it. */
export const MOCK_OFFLINE_KEY = 'kairo.mock.offline';

function offline(): boolean {
  try {
    return localStorage.getItem(MOCK_OFFLINE_KEY) === 'true';
  } catch {
    return false;
  }
}

/**
 * Every API call fails as a network error while the flag is on, so an end-to-end test can open the
 * app cold with only its local data (flow 20, decision 7). Off, it lets the other handlers answer.
 */
export const offlineHandlers = [
  http.all(`${env.apiBaseUrl}/*`, () => (offline() ? HttpResponse.error() : undefined)),
];
