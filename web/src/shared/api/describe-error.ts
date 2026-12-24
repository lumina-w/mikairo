import { i18n } from '@/shared/i18n/i18n';
import { isApiError } from '@/shared/api/problem';

/**
 * What went wrong, in the terms the person sees. The HTTP status and the error code only pick
 * the kind; neither is ever shown.
 */
export type ErrorKind =
  | 'itemGone'
  | 'sessionExpired'
  | 'forbidden'
  | 'rateLimited'
  | 'server'
  | 'unavailable'
  | 'offline'
  | 'timeout'
  | 'newVersion'
  | 'unexpected';

// The messages browsers give a lazy route whose file a new deploy removed.
const CHUNK_FAILURE =
  /dynamically imported module|importing a module script failed|error loading dynamically imported module|loading (css )?chunk [\w-]+ failed|unable to preload css/i;

/** A route file that no longer exists on the server: a new version was deployed meanwhile. */
export function isChunkLoadError(error: unknown): boolean {
  return (
    error instanceof Error && (error.name === 'ChunkLoadError' || CHUNK_FAILURE.test(error.message))
  );
}

export function errorKind(error: unknown): ErrorKind {
  if (isChunkLoadError(error)) return 'newVersion';
  if (!isApiError(error)) return 'unexpected';
  if (error.code === 'timeout') return 'timeout';
  if (error.isNetwork) return 'offline';
  const { status } = error;
  if (status === 401) return 'sessionExpired';
  if (status === 403) return 'forbidden';
  if (status === 404 || status === 410) return 'itemGone';
  if (status === 429) return 'rateLimited';
  if (status === 502 || status === 503 || status === 504) return 'unavailable';
  return 'server';
}

/** The id support can trace: only a failure the API answered has one. */
export function supportReference(error: unknown): string | undefined {
  return isApiError(error) ? error.requestId : undefined;
}

/** A wait in words, such as "en 2 minutos" or "in 30 seconds", rounded up. */
export function waitWords(seconds: number): string {
  if (seconds < 60)
    return i18n.t('common:wait.seconds', { count: Math.max(1, Math.ceil(seconds)) });
  if (seconds < 3600) return i18n.t('common:wait.minutes', { count: Math.ceil(seconds / 60) });
  return i18n.t('common:wait.hours', { count: Math.ceil(seconds / 3600) });
}

/** The text of an error shown inline (a Banner, a toast): the API's translated words first. */
export function describeError(error: unknown): string {
  const kind = errorKind(error);
  // The wait comes in words from Retry-After, never as the server's count of seconds.
  if (kind === 'rateLimited' && isApiError(error) && error.retryAfterSeconds) {
    return i18n.t('common:problem.rateLimitedWait', { wait: waitWords(error.retryAfterSeconds) });
  }
  if (isApiError(error) && error.detail) return error.detail;
  return i18n.t(`common:problem.${kind}`);
}
