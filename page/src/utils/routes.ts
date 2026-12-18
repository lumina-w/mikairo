export const LOCALES = ['es', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'es';

export type PageKey = 'home' | 'privacy' | 'terms' | 'dataProtection';

/** Spanish lives at the root and English under `/en/`, as in the design. */
export const PATHS: Record<Locale, Record<PageKey, string>> = {
  es: {
    home: '/',
    privacy: '/privacidad/',
    terms: '/terminos/',
    dataProtection: '/habeas-data/',
  },
  en: {
    home: '/en/',
    privacy: '/en/privacy/',
    terms: '/en/terms/',
    dataProtection: '/en/data-protection/',
  },
};

export function pathFor(locale: Locale, page: PageKey): string {
  return PATHS[locale][page];
}

export function otherLocale(locale: Locale): Locale {
  return locale === 'es' ? 'en' : 'es';
}

/** Hreflang alternates of a page, including `x-default` (Spanish). */
export function alternates(page: PageKey): { hreflang: string; path: string }[] {
  return [
    ...LOCALES.map((l) => ({ hreflang: l, path: PATHS[l][page] })),
    { hreflang: 'x-default', path: PATHS[DEFAULT_LOCALE][page] },
  ];
}
