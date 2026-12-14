import type { components } from '@/shared/api/schema.gen';

export type ErrorCode = components['schemas']['ErrorCode'];
export type Problem = components['schemas']['Problem'];
export type FieldErrors = NonNullable<Problem['errors']>;

/** Error envelope of the django-allauth headless endpoints (documented exception to RFC 9457). */
export interface AllauthError {
  message: string;
  code: string;
  param?: string;
}

/**
 * Typed error for every failed API call. RFC 9457 bodies keep their `code`
 * and field `errors`; allauth envelopes are normalized to the same shape.
 * Network failures have status 0 and code `network_error`.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode | 'network_error' | (string & {});
  readonly title: string;
  readonly detail: string | undefined;
  readonly fieldErrors: FieldErrors;
  readonly current: unknown;
  /** On `409 account_pending_deletion` (login): when the account will be purged. */
  readonly purgeAfter: string | undefined;
  readonly retryAfterSeconds: number | undefined;

  constructor(init: {
    status: number;
    code: string;
    title: string;
    detail?: string | undefined;
    fieldErrors?: FieldErrors | undefined;
    current?: unknown;
    purgeAfter?: string | undefined;
    retryAfterSeconds?: number | undefined;
  }) {
    super(init.title);
    this.name = 'ApiError';
    this.status = init.status;
    this.code = init.code;
    this.title = init.title;
    this.detail = init.detail;
    this.fieldErrors = init.fieldErrors ?? {};
    this.current = init.current;
    this.purgeAfter = init.purgeAfter;
    this.retryAfterSeconds = init.retryAfterSeconds;
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function isProblem(body: unknown): body is Problem {
  return isRecord(body) && typeof body.code === 'string' && typeof body.status === 'number';
}

function isAllauthErrorBody(body: unknown): body is { status: number; errors: AllauthError[] } {
  return isRecord(body) && Array.isArray(body.errors);
}

function retryAfter(response: Response | undefined): number | undefined {
  const header = response?.headers.get('Retry-After');
  if (!header) return undefined;
  const seconds = Number(header);
  return Number.isFinite(seconds) ? seconds : undefined;
}

/** Builds an ApiError from a failed response body (RFC 9457 or allauth). */
export function toApiError(body: unknown, response?: Response): ApiError {
  const status =
    response?.status ?? (isRecord(body) && typeof body.status === 'number' ? body.status : 0);
  if (isProblem(body)) {
    return new ApiError({
      status: body.status,
      code: body.code,
      title: body.title,
      detail: body.detail,
      fieldErrors: body.errors,
      current: body.current,
      purgeAfter: body.purge_after,
      retryAfterSeconds: retryAfter(response),
    });
  }
  if (isAllauthErrorBody(body)) {
    const fieldErrors: FieldErrors = {};
    for (const error of body.errors) {
      const key = error.param ?? 'non_field_errors';
      (fieldErrors[key] ??= []).push({ code: error.code, message: error.message });
    }
    const first = body.errors[0];
    return new ApiError({
      status,
      code: first?.code ?? 'validation_error',
      title: first?.message ?? '',
      fieldErrors,
      retryAfterSeconds: retryAfter(response),
    });
  }
  return new ApiError({
    status,
    code: status === 429 ? 'rate_limited' : status >= 500 ? 'server_error' : 'unknown_error',
    title: response?.statusText ?? '',
    retryAfterSeconds: retryAfter(response),
  });
}

export function networkError(cause: unknown): ApiError {
  const error = new ApiError({ status: 0, code: 'network_error', title: 'Network error' });
  error.cause = cause;
  return error;
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}
