import { describe, expect, it } from 'vitest';
import { PATHS, alternates, otherLocale, pathFor } from '@/utils/routes';

describe('routes', () => {
  it('keeps Spanish at the root and English under /en/', () => {
    expect(pathFor('es', 'dataProtection')).toBe('/habeas-data/');
    expect(pathFor('en', 'dataProtection')).toBe('/en/data-protection/');
    expect(Object.values(PATHS.en).every((p) => p.startsWith('/en/'))).toBe(true);
  });

  it('uses trailing slashes everywhere', () => {
    for (const locale of ['es', 'en'] as const) {
      for (const path of Object.values(PATHS[locale])) expect(path.endsWith('/')).toBe(true);
    }
  });

  it('lists both locales plus x-default as alternates', () => {
    expect(alternates('privacy')).toEqual([
      { hreflang: 'es', path: '/privacidad/' },
      { hreflang: 'en', path: '/en/privacy/' },
      { hreflang: 'x-default', path: '/privacidad/' },
    ]);
  });

  it('switches locale', () => {
    expect(otherLocale('es')).toBe('en');
    expect(otherLocale('en')).toBe('es');
  });
});
