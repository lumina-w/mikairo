import type { LocaleContent } from '@content';
import type { Locale } from '@/utils/routes';

export interface LocalizedText {
  es: string;
  en: string;
}

export interface CatalogValueItem {
  code: string;
  title: LocalizedText;
  description: LocalizedText;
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
  value_proposition: {
    headline: LocalizedText;
    subheadline: LocalizedText;
    differentiators: CatalogValueItem[];
    audiences: CatalogValueItem[];
  };
  announcement: CatalogAnnouncement | null;
  updated_at: string;
}

export interface CatalogFeature {
  code: string;
  category: string;
  status: string;
  is_highlighted: boolean;
  sort_order: number;
  name: LocalizedText;
  summary: LocalizedText;
  description: LocalizedText;
  docs_path: string | null;
  updated_at: string;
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
  prices: {
    currency: string;
    interval: string;
    amount: string;
    launch_amount: string | null;
  }[];
  limits: {
    key: string;
    value: number | boolean | string | null;
    value_type: string;
    label: LocalizedText;
  }[];
  feature_codes: string[];
  cta_label: LocalizedText;
  updated_at: string;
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

export interface CatalogSnapshot {
  product: CatalogProduct;
  features: CatalogFeature[];
  plans: CatalogPlan[];
  faqs: CatalogFaq[];
}

type BenefitKey = 'minimum' | 'planned' | 'focus' | 'quit' | 'offline' | 'streaks' | 'report';

const FEATURE_TO_BENEFIT: Record<string, BenefitKey> = {
  habit_tracking: 'minimum',
  quit_habits: 'quit',
  google_calendar_sync: 'planned',
  focus_timer: 'focus',
  offline_sync: 'offline',
  streaks_and_coins: 'streaks',
  weekly_reports: 'report',
  reports_and_export: 'report',
};

const FETCH_TIMEOUT_MS = 5000;
const cache = new Map<string, Promise<CatalogSnapshot | null>>();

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
): Promise<CatalogSnapshot | null> {
  const base = apiUrl.trim().replace(/\/+$/, '');
  if (!base) return null;

  const [product, features, plans, faqs] = await Promise.all([
    fetchJson<CatalogProduct>(`${base}/api/v1/public/product`, fetcher),
    fetchJson<CatalogListEnvelope<CatalogFeature> | CatalogFeature[]>(`${base}/api/v1/public/features`, fetcher),
    fetchJson<CatalogListEnvelope<CatalogPlan> | CatalogPlan[]>(`${base}/api/v1/public/plans`, fetcher),
    fetchJson<CatalogListEnvelope<CatalogFaq> | CatalogFaq[]>(`${base}/api/v1/public/faqs?surface=landing`, fetcher),
  ]);

  if (!product) return null;

  return {
    product,
    features: unwrapItems(features),
    plans: unwrapItems(plans),
    faqs: unwrapItems(faqs),
  };
}

/** Build-time cached catalog loader. Returns null when offline or unconfigured. */
export function loadCatalog(): Promise<CatalogSnapshot | null> {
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

function pickText(text: LocalizedText | null | undefined, locale: Locale, fallback: string): string {
  const value = text?.[locale]?.trim();
  return value ? value : fallback;
}

export function formatPlanAmount(amount: string, currency: 'COP' | 'USD', locale: Locale): string {
  const numeric = Number.parseFloat(amount);
  if (!Number.isFinite(numeric)) return amount;
  if (currency === 'COP') {
    const formatted = Math.round(numeric).toLocaleString(locale === 'es' ? 'es-CO' : 'en-US');
    return `$${formatted} COP`;
  }
  const decimals = Number.isInteger(numeric) ? 0 : 2;
  const formatted = numeric.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: 2,
  });
  return `$${formatted} USD`;
}

/** Merge live catalog data into the static locale fallback without breaking layout contracts. */
export function mergeCatalogContent(
  base: LocaleContent,
  catalog: CatalogSnapshot | null,
  locale: Locale,
): LocaleContent {
  if (!catalog) return base;

  const { product, features, plans, faqs } = catalog;
  const benefits = { ...base.landing.benefits };

  for (const feature of features) {
    const key = FEATURE_TO_BENEFIT[feature.code];
    if (!key) continue;
    const current = benefits[key];
    benefits[key] = {
      ...current,
      title: pickText(feature.name, locale, current.title),
      description: pickText(feature.summary, locale, current.description),
    } as never;
  }

  const faqItems =
    faqs.length > 0
      ? faqs.map((faq) => ({
          id: faq.code,
          question: pickText(faq.question, locale, faq.code),
          answer: pickText(faq.answer, locale, ''),
        }))
      : base.landing.faq.items;

  const resolvedPlans =
    plans.length > 0
      ? [...plans]
          .sort((a, b) => a.sort_order - b.sort_order)
          .map((plan) => ({
            code: plan.code,
            name: pickText(plan.name, locale, plan.code),
            description: pickText(plan.description, locale, ''),
            badge: plan.badge ? pickText(plan.badge, locale, '') || null : null,
            isFeatured: plan.is_featured,
            pricingMode: plan.pricing_mode,
            prices: plan.prices
              .filter(
                (
                  p,
                ): p is {
                  currency: 'COP' | 'USD';
                  interval: 'month' | 'year';
                  amount: string;
                  launch_amount: string | null;
                } =>
                  (p.currency === 'COP' || p.currency === 'USD') && (p.interval === 'month' || p.interval === 'year'),
              )
              .map((p) => ({
                currency: p.currency,
                interval: p.interval,
                amount: p.amount,
                launchAmount: p.launch_amount,
              })),
            limits: plan.limits.map((limit) => ({
              key: limit.key,
              included: limit.value_type === 'boolean' ? Boolean(limit.value) : true,
              label: pickText(limit.label, locale, limit.key),
            })),
            ctaLabel: pickText(plan.cta_label, locale, base.site.cta),
          }))
      : base.landing.pricing.plans;

  return {
    ...base,
    site: {
      ...base.site,
      footer: {
        ...base.site.footer,
        description: pickText(product.tagline, locale, base.site.footer.description),
      },
    },
    landing: {
      ...base.landing,
      meta: {
        ...base.landing.meta,
        description: pickText(product.summary, locale, base.landing.meta.description),
      },
      hero: {
        ...base.landing.hero,
        subtitle: pickText(product.value_proposition?.subheadline, locale, base.landing.hero.subtitle),
      },
      benefits,
      pricing: {
        ...base.landing.pricing,
        plans: resolvedPlans,
      },
      faq: {
        ...base.landing.faq,
        items: faqItems,
      },
    },
  };
}
