import { describe, expect, it } from 'vitest';
import { ApiError, isApiError, networkError, toApiError } from '@/shared/api/problem';

describe('RFC 9457 errors', () => {
  it('keeps code, field errors and the current version', () => {
    const response = new Response(null, { status: 409, headers: { 'Retry-After': '7' } });
    const error = toApiError(
      {
        type: 'x',
        title: 'Stale',
        status: 409,
        code: 'stale_update',
        errors: { title: [{ code: 'required', message: 'Required' }] },
        current: { id: '1' },
      },
      response,
    );
    expect(error).toBeInstanceOf(ApiError);
    expect(error.code).toBe('stale_update');
    expect(error.fieldErrors.title?.[0]?.message).toBe('Required');
    expect(error.current).toEqual({ id: '1' });
    expect(error.retryAfterSeconds).toBe(7);
  });

  it('keeps the purge date of an account pending deletion', () => {
    const error = toApiError(
      {
        type: 'x',
        title: 'Account pending deletion',
        status: 409,
        code: 'account_pending_deletion',
        purge_after: '2026-11-16T14:30:00Z',
      },
      new Response(null, { status: 409 }),
    );
    expect(error.code).toBe('account_pending_deletion');
    expect(error.purgeAfter).toBe('2026-11-16T14:30:00Z');
  });

  it('normalizes allauth envelopes to field errors', () => {
    const error = toApiError(
      {
        status: 400,
        errors: [
          { message: 'Wrong', code: 'email_password_mismatch', param: 'password' },
          { message: 'Other', code: 'x' },
        ],
      },
      new Response(null, { status: 400 }),
    );
    expect(error.code).toBe('email_password_mismatch');
    expect(error.fieldErrors.password?.[0]?.code).toBe('email_password_mismatch');
    expect(error.fieldErrors.non_field_errors?.[0]?.code).toBe('x');
  });

  it('classifies bodies it does not know by status', () => {
    expect(toApiError(undefined, new Response(null, { status: 429 })).code).toBe('rate_limited');
    expect(toApiError('oops', new Response(null, { status: 502 })).code).toBe('server_error');
    expect(toApiError(null, new Response(null, { status: 418 })).code).toBe('unknown_error');
  });

  it('marks network failures', () => {
    const error = networkError(new TypeError('fail'));
    expect(error.isNetwork).toBe(true);
    expect(isApiError(error)).toBe(true);
    expect(isApiError(new Error('x'))).toBe(false);
  });
});

describe('request id', () => {
  it('comes from the problem body, else from the X-Request-ID header', () => {
    const headers = { 'X-Request-ID': 'from-header' };
    const fromBody = toApiError(
      { type: 'x', title: 'Boom', status: 500, code: 'server_error', request_id: 'from-body' },
      new Response(null, { status: 500, headers }),
    );
    expect(fromBody.requestId).toBe('from-body');
    const fromHeader = toApiError(undefined, new Response(null, { status: 502, headers }));
    expect(fromHeader.requestId).toBe('from-header');
    expect(networkError(undefined).requestId).toBeUndefined();
  });
});
