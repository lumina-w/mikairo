import { afterAll, afterEach, beforeAll } from 'vitest';
import { resetCsrfToken } from '@/shared/api/csrf';
import { server } from '@/mocks/node';

/** Starts the contract mocks for the current test file. */
export function setupMockServer() {
  beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
  afterEach(() => {
    server.resetHandlers();
    resetCsrfToken();
  });
  afterAll(() => server.close());
  return server;
}
