import {
  APP_URL,
  CONTACT_WHATSAPP,
  GAMIFICATION,
  SUPPORT_EMAIL,
  WHATSAPP_MESSAGE,
  type Lang,
} from '@/utils/constants';

export interface LocalizedText {
  es: string;
  en: string;
}

export interface CatalogAnnouncement {
  is_active: boolean;
  text: LocalizedText;
  cta_label: LocalizedText | null;
  cta_url: string | null;
}

export interface CatalogProduct {
  slug: string;
  name: string;
  availability: string;
  waitlist_url: string | null;
  app_url: string;
  docs_url: string;
  support_email: string;
  contact_whatsapp: string | null;
  supported_locales: string[];
  tagline: LocalizedText;
  summary: LocalizedText;
  announcement: CatalogAnnouncement | null;
  updated_at: string;
}

export interface CatalogParameters {
  privacy_policy_version: number;
  gamification: {
    coins_per_minimum: number;
    coins_per_target: number;
    streak_freeze_price: number;
    streak_freeze_window_hours: number;
    streak_freeze_max_available: number;
    consolidation_periods: number;
  };
}

export interface CatalogFaq {
  code: string;
  category: string;
  surfaces: string[];
  sort_order: number;
  question: LocalizedText;
  answer: LocalizedText;
  updated_at: string;
}

export interface CatalogPlanPrice {
  currency: string;
  interval: string;
  amount: string;
  launch_amount: string | null;
}

export interface CatalogPlanLimit {
  key: string;
  value: number | boolean | string | null;
  value_type: string;
  label: LocalizedText;
}

export interface CatalogPlan {
  code: string;
  status: string;
  is_featured: boolean;
  sort_order: number;
  name: LocalizedText;
  description: LocalizedText;
  badge: LocalizedText | null;
  pricing_mode: string;
  prices?: CatalogPlanPrice[];
  limits?: CatalogPlanLimit[];
  feature_codes?: string[];
  cta_label: LocalizedText;
  updated_at: string;
}

export interface DocsCatalogSnapshot {
  product: CatalogProduct | null;
  parameters: CatalogParameters | null;
  plans: CatalogPlan[];
  faqs: CatalogFaq[];
}

export interface ResolvedGamification {
  coinsPerMinimum: number;
  coinsPerTarget: number;
  freezePrice: number;
  freezeMaxAvailable: number;
  freezeWindowHours: number;
  consolidation: number;
}

export interface ResolvedProductLinks {
  appUrl: string;
  supportEmail: string;
  whatsappHref: (lang: Lang) => string;
}

export interface ResolvedAnnouncement {
  text: string;
  ctaLabel: string | null;
  ctaUrl: string | null;
}

const FETCH_TIMEOUT_MS = 5000;
const cache = new Map<string, Promise<DocsCatalogSnapshot | null>>();

function getConfiguredApiUrl(): string {
  const fromImportMeta = import.meta.env.CATALOG_API_URL;
  const fromProcess = typeof process !== 'undefined' ? process.env.CATALOG_API_URL : undefined;
  return (fromImportMeta || fromProcess || '').trim().replace(/\/+$/, '');
}

async function fetchJson<T>(url: string, fetcher: typeof fetch): Promise<T | null> {
  try {
    const response = await fetcher(url, {
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

interface CatalogListEnvelope<T> {
  items: T[];
}

function unwrapItems<T>(payload: CatalogListEnvelope<T> | T[] | null): T[] {
  if (Array.isArray(payload)) return payload;
  if (payload && Array.isArray(payload.items)) return payload.items;
  return [];
}

export async function fetchCatalog(
  apiUrl: string = getConfiguredApiUrl(),
  fetcher: typeof fetch = fetch,
): Promise<DocsCatalogSnapshot | null> {
  const base = apiUrl.trim().replace(/\/+$/, '');
  if (!base) return null;

  const [product, parameters, plans, faqs] = await Promise.all([
    fetchJson<CatalogProduct>(`${base}/api/v1/public/product`, fetcher),
    fetchJson<CatalogParameters>(`${base}/api/v1/public/parameters`, fetcher),
    fetchJson<CatalogListEnvelope<CatalogPlan> | CatalogPlan[]>(
      `${base}/api/v1/public/plans`,
      fetcher,
    ),
    fetchJson<CatalogListEnvelope<CatalogFaq> | CatalogFaq[]>(
      `${base}/api/v1/public/faqs?surface=docs`,
      fetcher,
    ),
  ]);

  if (!product && !parameters) return null;

  return {
    product,
    parameters,
    plans: unwrapItems(plans),
    faqs: unwrapItems(faqs),
  };
}

/** Build-time cached catalog loader. Returns null when offline or unconfigured. */
export function loadCatalog(): Promise<DocsCatalogSnapshot | null> {
  const base = getConfiguredApiUrl();
  if (!base) return Promise.resolve(null);

  const cached = cache.get(base);
  if (cached) return cached;

  const pending = fetchCatalog(base);
  cache.set(base, pending);
  return pending;
}

export function clearCatalogCache(): void {
  cache.clear();
}

export function resolveGamification(catalog: DocsCatalogSnapshot | null): ResolvedGamification {
  const g = catalog?.parameters?.gamification;
  if (!g) return { ...GAMIFICATION };
  return {
    coinsPerMinimum: g.coins_per_minimum,
    coinsPerTarget: g.coins_per_target,
    freezePrice: g.streak_freeze_price,
    freezeWindowHours: g.streak_freeze_window_hours,
    freezeMaxAvailable: g.streak_freeze_max_available,
    consolidation: g.consolidation_periods,
  };
}

export function resolveProductLinks(catalog: DocsCatalogSnapshot | null): ResolvedProductLinks {
  const product = catalog?.product;
  const appUrl = product?.app_url?.trim() || APP_URL;
  const supportEmail = product?.support_email?.trim() || SUPPORT_EMAIL;
  const whatsappDigits = (product?.contact_whatsapp || CONTACT_WHATSAPP).replace(/\D/g, '');
  return {
    appUrl,
    supportEmail,
    whatsappHref: (lang: Lang) =>
      `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(WHATSAPP_MESSAGE[lang])}`,
  };
}

export function resolveAnnouncement(
  catalog: DocsCatalogSnapshot | null,
  lang: Lang,
): ResolvedAnnouncement | null {
  const announcement = catalog?.product?.announcement;
  if (!announcement || !announcement.is_active) return null;
  const text = announcement.text?.[lang]?.trim();
  if (!text) return null;
  return {
    text,
    ctaLabel: announcement.cta_label?.[lang]?.trim() || null,
    ctaUrl: announcement.cta_url?.trim() || null,
  };
}

const DEFAULT_PLANS: CatalogPlan[] = [
  {
    code: 'free',
    status: 'active',
    is_featured: false,
    sort_order: 10,
    name: { es: 'Gratis', en: 'Free' },
    description: {
      es: 'Empieza a construir constancia con metas mínimas desde el primer día.',
      en: 'Start building consistency with minimum goals from day one.',
    },
    badge: null,
    pricing_mode: 'free',
    prices: [
      { currency: 'COP', interval: 'month', amount: '0.00', launch_amount: null },
      { currency: 'COP', interval: 'year', amount: '0.00', launch_amount: null },
      { currency: 'USD', interval: 'month', amount: '0.00', launch_amount: null },
      { currency: 'USD', interval: 'year', amount: '0.00', launch_amount: null },
    ],
    limits: [
      {
        key: 'max_active_habits',
        value: 5,
        value_type: 'integer',
        label: { es: 'Hasta 5 hábitos activos', en: 'Up to 5 active habits' },
      },
      {
        key: 'history_days',
        value: 30,
        value_type: 'integer',
        label: { es: 'Historial de los últimos 30 días', en: 'Last 30 days of history' },
      },
      {
        key: 'offline_sync',
        value: true,
        value_type: 'boolean',
        label: { es: 'Modo offline y PWA instalable', en: 'Offline mode and installable PWA' },
      },
      {
        key: 'google_calendar_sync',
        value: false,
        value_type: 'boolean',
        label: { es: 'Integración con Google Calendar', en: 'Google Calendar integration' },
      },
      {
        key: 'csv_import',
        value: false,
        value_type: 'boolean',
        label: { es: 'Importación de historial CSV', en: 'CSV history import' },
      },
    ],
    cta_label: { es: 'Empezar gratis', en: 'Start for free' },
    updated_at: '',
  },
  {
    code: 'pro',
    status: 'active',
    is_featured: true,
    sort_order: 20,
    name: { es: 'Pro', en: 'Pro' },
    description: {
      es: 'Conecta tu calendario, mide tus sesiones de enfoque y compara lo planeado contra lo realizado.',
      en: 'Connect your calendar, measure focus sessions and compare planned versus actual progress.',
    },
    badge: { es: 'Precio de lanzamiento', en: 'Launch price' },
    pricing_mode: 'paid',
    prices: [
      { currency: 'COP', interval: 'month', amount: '19900.00', launch_amount: '12900.00' },
      { currency: 'COP', interval: 'year', amount: '169900.00', launch_amount: '99900.00' },
      { currency: 'USD', interval: 'month', amount: '5.99', launch_amount: '3.99' },
      { currency: 'USD', interval: 'year', amount: '49.99', launch_amount: '29.99' },
    ],
    limits: [
      {
        key: 'max_active_habits',
        value: null,
        value_type: 'integer',
        label: { es: 'Hábitos activos ilimitados', en: 'Unlimited active habits' },
      },
      {
        key: 'history_days',
        value: null,
        value_type: 'integer',
        label: { es: 'Historial completo y reporte semanal', en: 'Full history and weekly report' },
      },
      {
        key: 'offline_sync',
        value: true,
        value_type: 'boolean',
        label: { es: 'Modo offline y PWA instalable', en: 'Offline mode and installable PWA' },
      },
      {
        key: 'google_calendar_sync',
        value: true,
        value_type: 'boolean',
        label: {
          es: 'Integración con Google Calendar (planeado vs. realizado)',
          en: 'Google Calendar integration (planned vs. actual)',
        },
      },
      {
        key: 'csv_import',
        value: true,
        value_type: 'boolean',
        label: { es: 'Importación de historial CSV', en: 'CSV history import' },
      },
    ],
    cta_label: { es: 'Elegir Pro', en: 'Choose Pro' },
    updated_at: '',
  },
];

export function resolvePlans(catalog: DocsCatalogSnapshot | null): CatalogPlan[] {
  const plans = catalog?.plans;
  if (!plans || plans.length === 0) return DEFAULT_PLANS;
  return [...plans].sort((a, b) => a.sort_order - b.sort_order);
}

export function formatPlanPrice(amount: string, currency: string, lang: Lang): string {
  const numeric = Number.parseFloat(amount);
  if (!Number.isFinite(numeric)) return amount;
  if (currency === 'COP') {
    const formatted = Math.round(numeric).toLocaleString(lang === 'es' ? 'es-CO' : 'en-US');
    return `$${formatted} COP`;
  }
  const decimals = Number.isInteger(numeric) ? 0 : 2;
  const formatted = numeric.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: 2,
  });
  return `$${formatted} USD`;
}
