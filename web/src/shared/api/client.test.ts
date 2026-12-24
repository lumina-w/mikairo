import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  REQUEST_TIMEOUT_MS,
  UNAUTHORIZED_EVENT,
  apiEvents,
  apiFetch,
  unwrap,
} from '@/shared/api/client';
import { resetCsrfToken } from '@/shared/api/csrf';

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  resetCsrfToken();
  vi.unstubAllGlobals();
});

describe('apiFetch', () => {
  it('sends the CSRF token and language on unsafe requests', async () => {
    const fetchMock = vi.fn<(input: Request | string) => Promise<Response>>(async (input) =>
      (typeof input === 'string' ? input : input.url).endsWith('/auth/csrf')
        ? json({ csrf_token: 'tok' })
        : json({}),
    );
    vi.stubGlobal('fetch', fetchMock);
    await apiFetch(
      new Request('http://app.mikairo.localhost:5174/api/v1/logs', { method: 'POST' }),
    );
    const sent = fetchMock.mock.calls.at(-1)?.[0] as Request;
    expect(sent.headers.get('X-CSRFToken')).toBe('tok');
    expect(sent.headers.get('Accept-Language')).toBe('es');
    expect(sent.credentials).toBe('include');
  });

  it('refreshes the CSRF token once after a 403', async () => {
    let tokens = 0;
    let posts = 0;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: Request | string) => {
        const url = typeof input === 'string' ? input : input.url;
        if (url.endsWith('/auth/csrf')) return json({ csrf_token: `tok${++tokens}` });
        posts += 1;
        return json({}, posts === 1 ? 403 : 200);
      }),
    );
    const response = await apiFetch(
      new Request('http://app.mikairo.localhost:5174/api/v1/logs', { method: 'POST', body: '{}' }),
    );
    expect(response.status).toBe(200);
    expect(tokens).toBe(2);
  });

  it('announces a 401 outside the auth endpoints and turns network failures into ApiError', async () => {
    const listener = vi.fn();
    apiEvents.addEventListener(UNAUTHORIZED_EVENT, listener);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => json({}, 401)),
    );
    await apiFetch(new Request('http://app.mikairo.localhost:5174/api/v1/today'));
    await apiFetch(
      new Request('http://app.mikairo.localhost:5174/api/v1/auth/browser/v1/auth/session'),
    );
    expect(listener).toHaveBeenCalledTimes(1);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new TypeError('offline'))),
    );
    await expect(
      apiFetch(new Request('http://app.mikairo.localhost:5174/api/v1/today')),
    ).rejects.toMatchObject({
      code: 'network_error',
    });
    apiEvents.removeEventListener(UNAUTHORIZED_EVENT, listener);
  });
});

describe('unwrap', () => {
  it('returns data or throws the typed error', async () => {
    await expect(
      unwrap(Promise.resolve({ data: 1, response: new Response(null, { status: 200 }) })),
    ).resolves.toBe(1);
    await expect(
      unwrap(
        Promise.resolve({
          error: { title: 'x', status: 404, code: 'not_found', type: 't' },
          response: new Response(null, { status: 404 }),
        }),
      ),
    ).rejects.toMatchObject({ status: 404, code: 'not_found' });
  });
});

describe('apiFetch timeout', () => {
  it('gives up on a server that does not answer in time', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', () => new Promise<Response>(() => undefined));
    const pending = apiFetch(new Request('http://localhost/api/v1/me'));
    const settled = expect(pending).rejects.toMatchObject({ code: 'timeout', status: 0 });
    await vi.advanceTimersByTimeAsync(REQUEST_TIMEOUT_MS);
    await settled;
    vi.useRealTimers();
  });
});
