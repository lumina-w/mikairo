import i18n, { type InitOptions } from 'i18next';
import resourcesToBackend from 'i18next-resources-to-backend';
import { initReactI18next } from 'react-i18next';
import { env } from '@/app/env/env';
import { deepMerge } from '@/shared/lib/deep-merge';
import enCommonExtra from '@/shared/i18n/extra/en/common.json';
import esCommonExtra from '@/shared/i18n/extra/es/common.json';
import enErrorsExtra from '@/shared/i18n/extra/en/errors.json';
import esErrorsExtra from '@/shared/i18n/extra/es/errors.json';
import enCommon from '@/shared/i18n/locales/en/common.json';
import enErrors from '@/shared/i18n/locales/en/errors.json';
import esCommon from '@/shared/i18n/locales/es/common.json';
import esErrors from '@/shared/i18n/locales/es/errors.json';

export const languages = ['es', 'en'] as const;
export type Language = (typeof languages)[number];

/** The 17 namespaces of the design handoff, one per screen area, plus the app's own (`extra/`). */
export const namespaces = [
  'common',
  'auth',
  'onboarding',
  'today',
  'week',
  'calendar',
  'habitForm',
  'habitDetail',
  'sessions',
  'dashboard',
  'report',
  'milestones',
  'archive',
  'categories',
  'shop',
  'settings',
  'errors',
  'stopwatch',
  'goals',
  'vision',
  'tasks',
  'routines',
  'savings',
] as const;
export type Namespace = (typeof namespaces)[number];

const LANG_KEY = 'kairo.lang';

export function isLanguage(value: unknown): value is Language {
  return value === 'es' || value === 'en';
}

function storedLanguage(): Language | null {
  try {
    const value = localStorage.getItem(LANG_KEY);
    return isLanguage(value) ? value : null;
  } catch {
    return null;
  }
}

function browserLanguage(): Language | null {
  const candidates = navigator.languages.length > 0 ? navigator.languages : [navigator.language];
  for (const candidate of candidates) {
    const base = candidate.slice(0, 2).toLowerCase();
    if (isLanguage(base)) return base;
  }
  return null;
}

/** Resolution before the account is known: stored choice, then browser, then the build default. */
export function initialLanguage(): Language {
  return storedLanguage() ?? browserLanguage() ?? env.defaultLanguage;
}

// Each namespace is its own chunk (precached by the service worker, so both
// languages work offline). App-specific strings that the handoff does not have
// live in ./extra and are merged over the handoff files.
const base = import.meta.glob<{ default: Record<string, unknown> }>('./locales/*/*.json');
const extra = import.meta.glob<{ default: Record<string, unknown> }>('./extra/*/*.json');

async function loadNamespace(lng: string, ns: string): Promise<Record<string, unknown>> {
  const loadBase = base[`./locales/${lng}/${ns}.json`];
  const loadExtra = extra[`./extra/${lng}/${ns}.json`];
  const [baseModule, extraModule] = await Promise.all([loadBase?.(), loadExtra?.()]);
  return deepMerge(baseModule?.default ?? {}, extraModule?.default ?? {});
}

/**
 * The two namespaces every screen needs ship in the entry bundle, so the first screen does not
 * wait a round trip for them and the error pages work even when a route file fails to load; the
 * rest load per route.
 */
const bundled = {
  es: { common: deepMerge(esCommon, esCommonExtra), errors: deepMerge(esErrors, esErrorsExtra) },
  en: { common: deepMerge(enCommon, enCommonExtra), errors: deepMerge(enErrors, enErrorsExtra) },
};

export const i18nOptions: InitOptions = {
  lng: initialLanguage(),
  resources: bundled,
  partialBundledLanguages: true,
  fallbackLng: 'es',
  supportedLngs: [...languages],
  ns: ['common', 'errors'],
  defaultNS: 'common',
  load: 'languageOnly',
  returnNull: false,
  interpolation: {
    // React escapes rendered values; strings are never injected as HTML.
    escapeValue: false,
    defaultVariables: { appName: env.appName },
  },
  react: { useSuspense: true },
};

export function applyDocumentLanguage(lng: string): void {
  if (!isLanguage(lng)) return;
  document.documentElement.lang = lng;
  try {
    localStorage.setItem(LANG_KEY, lng);
  } catch {
    /* Storage unavailable: the choice lasts for this session only. */
  }
}

let initialized: Promise<unknown> | null = null;

export function initI18n(): Promise<unknown> {
  if (!initialized) {
    i18n.on('languageChanged', applyDocumentLanguage);
    initialized = i18n
      .use(resourcesToBackend(loadNamespace))
      .use(initReactI18next)
      .init(i18nOptions)
      .then(() => applyDocumentLanguage(i18n.language));
  }
  return initialized;
}

export { i18n };
