import { describe, expect, it } from 'vitest';
import { parseConsent, serializeConsent } from './consent-store';

describe('consent store', () => {
  it('round-trips a decision', () => {
    const raw = serializeConsent(true, new Date('2026-11-10T12:00:00Z'));
    expect(parseConsent(raw)).toEqual({ analytics: true, at: '2026-11-10T12:00:00.000Z' });
  });

  it('treats missing, corrupt or malformed values as no decision', () => {
    expect(parseConsent(null)).toBeNull();
    expect(parseConsent('{not json')).toBeNull();
    expect(parseConsent('{"analytics":"yes","at":"x"}')).toBeNull();
    expect(parseConsent('null')).toBeNull();
  });
});
