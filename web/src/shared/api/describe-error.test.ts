import { afterEach, describe, expect, it } from 'vitest';
import {
  describeError,
  errorKind,
  isChunkLoadError,
  supportReference,
  waitWords,
} from '@/shared/api/describe-error';
import { ApiError, networkError, timeoutError } from '@/shared/api/problem';
import { i18n } from '@/shared/i18n/i18n';

const failure = (status: number, extra: Partial<ConstructorParameters<typeof ApiError>[0]> = {}) =>
  new ApiError({ status, code: 'any_code', title: 'Any', ...extra });

afterEach(() => {
  void i18n.changeLanguage('es');
});

describe('errorKind', () => {
  it.each([
    [401, 'sessionExpired'],
    [403, 'forbidden'],
    [404, 'itemGone'],
    [410, 'itemGone'],
    [429, 'rateLimited'],
    [500, 'server'],
    [502, 'unavailable'],
    [503, 'unavailable'],
    [504, 'unavailable'],
    [409, 'server'],
  ])('maps a %i from the API to %s', (status, kind) => {
    expect(errorKind(failure(status))).toBe(kind);
  });

  it('tells no connection, a slow server, a new version and an app crash apart', () => {
    expect(errorKind(networkError(new TypeError('Failed to fetch')))).toBe('offline');
    expect(errorKind(timeoutError())).toBe('timeout');
    expect(
      errorKind(new TypeError('Failed to fetch dynamically imported module: /assets/today.js')),
    ).toBe('newVersion');
    expect(errorKind(new Error('Cannot read properties of undefined'))).toBe('unexpected');
  });

  it('recognises the chunk failures of every browser', () => {
    for (const message of [
      'Failed to fetch dynamically imported module: https://app/assets/a.js',
      'Importing a module script failed.',
      'error loading dynamically imported module',
      'Unable to preload CSS for /assets/a.css',
    ]) {
      expect(isChunkLoadError(new TypeError(message))).toBe(true);
    }
    expect(isChunkLoadError(new TypeError('Failed to fetch'))).toBe(false);
  });
});

describe('describeError', () => {
  it('shows the API translated detail, never its status or code', () => {
    const text = describeError(
      failure(500, { code: 'server_error', detail: 'No pudimos guardar el hábito.' }),
    );
    expect(text).toBe('No pudimos guardar el hábito.');
  });

  it('falls back to the words of each kind when the API sent no detail', () => {
    expect(describeError(failure(403))).toBe('Tu cuenta no tiene permiso para hacer esto.');
    expect(describeError(failure(503))).toBe(
      'El servicio no está disponible en este momento. Vuelve a intentarlo en unos minutos.',
    );
    expect(describeError(networkError(undefined))).toBe(
      'No hay conexión. Revisa tu internet y vuelve a intentarlo.',
    );
    expect(describeError(timeoutError())).toBe('Esto tardó demasiado. Vuelve a intentarlo.');
    for (const status of [401, 403, 404, 429, 500, 502]) {
      expect(describeError(failure(status))).not.toMatch(/\d{3}|any_code/);
    }
  });

  it('says the Retry-After wait in words', () => {
    expect(describeError(failure(429, { retryAfterSeconds: 120, detail: 'Wait 120 s' }))).toBe(
      'Demasiados intentos. Vuelve a intentarlo en 2 minutos.',
    );
    expect(describeError(failure(429))).toBe(
      'Demasiados intentos. Espera un momento y vuelve a intentarlo.',
    );
  });
});

describe('flow 05 errors', () => {
  const codes: [number, string][] = [
    [422, 'sensitive_consent_required'],
    [400, 'validation_error'],
    [400, 'confirmation_mismatch'],
    [401, 'reauthentication_required'],
    [410, 'export_expired'],
    [409, 'account_pending_deletion'],
    [410, 'account_restore_unavailable'],
    [429, 'rate_limited'],
  ];

  it('shows the translated detail of each code, and words without a status or code otherwise', () => {
    for (const [status, code] of codes) {
      expect(describeError(failure(status, { code, detail: `Detalle de ${status}` }))).toBe(
        `Detalle de ${status}`,
      );
      const words = describeError(failure(status, { code }));
      expect(words).not.toMatch(/\d{3}/);
      expect(words).not.toContain(code);
    }
  });
});

describe('waitWords', () => {
  it('rounds up to seconds, minutes or hours in the active language', async () => {
    expect(waitWords(1)).toBe('en 1 segundo');
    expect(waitWords(45)).toBe('en 45 segundos');
    expect(waitWords(61)).toBe('en 2 minutos');
    expect(waitWords(3600)).toBe('en 1 hora');
    await i18n.changeLanguage('en');
    expect(waitWords(30)).toBe('in 30 seconds');
    expect(waitWords(60)).toBe('in 1 minute');
  });
});

describe('supportReference', () => {
  it('is the request id of an API failure and nothing otherwise', () => {
    expect(supportReference(failure(500, { requestId: 'abc' }))).toBe('abc');
    expect(supportReference(new Error('crash'))).toBeUndefined();
  });
});
