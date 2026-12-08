import createClient from 'openapi-fetch';
import { env } from '@/app/env/env';
import { i18n } from '@/shared/i18n/i18n';
import { UNSAFE_METHODS, getCsrfToken, resetCsrfToken } from '@/shared/api/csrf';
import { networkError, toApiError } from '@/shared/api/problem';
import type { paths } from '@/shared/api/schema.gen';

/** Fired on a 401 outside the auth endpoints so the app can show "session expired" (16b). */
export const apiEvents = new EventTarget();
export const UNAUTHORIZED_EVENT = 'kairo:unauthorized';

function withHeaders(request: Request, csrf: string | null): Request {
  const headers = new Headers(request.headers);
  headers.set('Accept-Language', i18n.language || env.defaultLanguage);
  if (!headers.has('Accept')) headers.set('Accept', 'application/json');
  if (csrf) headers.set('X-CSRFToken', csrf);
  return new Request(request, { headers, credentials: 'include' });
}

/**
 * fetch used by the typed client: same-origin cookies, the language header,
 * the CSRF header on unsafe methods (refreshed once on a 403) and a typed
 * error for network failures. Never logs request or response bodies: habit
 * data is sensitive.
 */
export async function apiFetch(input: Request): Promise<Response> {
  const unsafe = UNSAFE_METHODS.has(input.method.toUpperCase());
  const retryCopy = unsafe ? input.clone() : null;
  try {
    const csrf = unsafe ? await getCsrfToken(env.apiBaseUrl) : null;
    let response = await fetch(withHeaders(input, csrf));
    if (unsafe && response.status === 403 && retryCopy) {
      resetCsrfToken();
      const fresh = await getCsrfToken(env.apiBaseUrl);
      response = await fetch(withHeaders(retryCopy, fresh));
    }
    if (
      response.status === 401 &&
      !new URL(input.url, location.origin).pathname.includes('/auth/')
    ) {
      apiEvents.dispatchEvent(new Event(UNAUTHORIZED_EVENT));
    }
    return response;
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause;
    throw networkError(cause);
  }
}

export const api = createClient<paths>({
  baseUrl: env.apiBaseUrl,
  credentials: 'include',
  fetch: apiFetch,
});

type Result<T> = { data?: T; error?: unknown; response: Response };

/** Returns the data of an openapi-fetch result or throws a typed ApiError. */
export async function unwrap<T>(promise: Promise<Result<T>>): Promise<T> {
  const { data, error, response } = await promise;
  if (!response.ok || error !== undefined) throw toApiError(error, response);
  return data as T;
}
