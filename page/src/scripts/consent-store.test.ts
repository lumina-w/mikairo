import { afterEach, describe, expect, it, vi } from 'vitest';
import { parseConsent, readConsent, serializeConsent, writeConsent } from '@/scripts/consent-store';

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

describe('consent storage', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('writes the choice and reads it back', () => {
    const store = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, value),
    });
    writeConsent(true);
    expect(readConsent()?.analytics).toBe(true);
  });

  it('survives blocked storage', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    vi.stubGlobal('localStorage', blocked);
    expect(() => writeConsent(false)).not.toThrow();
    expect(readConsent()).toBeNull();
  });
});
