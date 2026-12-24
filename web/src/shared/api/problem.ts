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
 * Network failures have status 0 and code `network_error`, a request that took too long status 0
 * and code `timeout`. `status` and `code` drive the app's logic; the person only ever sees
 * natural language (`describeError`) and, as a support reference, `requestId`.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: ErrorCode | 'network_error' | (string & {});
  readonly title: string;
  readonly detail: string | undefined;
  readonly fieldErrors: FieldErrors;
  /** On `409 stale_update`: the current server version of the resource. */
  readonly current: Problem['current'];
  /** On `409 account_pending_deletion` (login): when the account will be purged. */
  readonly purgeAfter: string | undefined;
  readonly retryAfterSeconds: number | undefined;
  /** The id the API gave the request (`request_id`, or the `X-Request-ID` header). */
  readonly requestId: string | undefined;
  /** The record a conflict points at, such as the label that already has the name. */
  readonly existingId: string | undefined;
  /** The limit a `*_limit_reached` refusal reached. */
  readonly limit: number | undefined;

  constructor(init: {
    status: number;
    code: string;
    title: string;
    detail?: string | undefined;
    fieldErrors?: FieldErrors | undefined;
    current?: Problem['current'];
    purgeAfter?: string | undefined;
    retryAfterSeconds?: number | undefined;
    requestId?: string | undefined;
    existingId?: string | undefined;
    limit?: number | undefined;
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
    this.requestId = init.requestId;
    this.existingId = init.existingId;
    this.limit = init.limit;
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

function requestIdHeader(response: Response | undefined): string | undefined {
  return response?.headers.get('X-Request-ID') ?? undefined;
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
      requestId: body.request_id ?? requestIdHeader(response),
      existingId: body.existing_id,
      limit: body.limit,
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
      requestId: requestIdHeader(response),
    });
  }
  return new ApiError({
    status,
    code: status === 429 ? 'rate_limited' : status >= 500 ? 'server_error' : 'unknown_error',
    title: response?.statusText ?? '',
    retryAfterSeconds: retryAfter(response),
    requestId: requestIdHeader(response),
  });
}

export function networkError(cause: unknown): ApiError {
  const error = new ApiError({ status: 0, code: 'network_error', title: 'Network error' });
  error.cause = cause;
  return error;
}

/** A request the server did not answer in time (see `REQUEST_TIMEOUT_MS`). */
export function timeoutError(): ApiError {
  return new ApiError({ status: 0, code: 'timeout', title: 'Timeout' });
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}
