import { initReactI18next } from 'react-i18next';
import { i18n, i18nOptions, namespaces } from '@/shared/i18n/i18n';
import { deepMerge } from '@/shared/lib/deep-merge';

type Module = { default: Record<string, unknown> };
const base = import.meta.glob<Module>('/src/shared/i18n/locales/*/*.json', { eager: true });
const extra = import.meta.glob<Module>('/src/shared/i18n/extra/*/*.json', { eager: true });

function resourcesFor(lng: string): Record<string, Record<string, unknown>> {
  const result: Record<string, Record<string, unknown>> = {};
  for (const ns of namespaces) {
    result[ns] = deepMerge(
      base[`/src/shared/i18n/locales/${lng}/${ns}.json`]?.default ?? {},
      extra[`/src/shared/i18n/extra/${lng}/${ns}.json`]?.default ?? {},
    );
  }
  return result;
}

/** Synchronous i18n for tests and stories: every namespace loaded, Spanish by default. */
export function initTestI18n(lng: 'es' | 'en' = 'es') {
  if (i18n.isInitialized) {
    void i18n.changeLanguage(lng);
    return i18n;
  }
  void i18n.use(initReactI18next).init({
    ...i18nOptions,
    lng,
    ns: [...namespaces],
    resources: { es: resourcesFor('es'), en: resourcesFor('en') },
    initAsync: false,
    react: { useSuspense: false },
  });
  return i18n;
}
