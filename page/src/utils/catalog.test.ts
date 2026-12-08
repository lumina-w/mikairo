import { getContent } from '@content';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearCatalogCache,
  fetchCatalog,
  formatPlanAmount,
  loadCatalog,
  mergeCatalogContent,
  type CatalogPlan,
  type CatalogSnapshot,
} from '@/utils/catalog';

const SAMPLE_CATALOG: CatalogSnapshot = {
  product: {
    slug: 'mikairo',
    name: 'Mi Kairo',
    availability: 'open',
    waitlist_url: null,
    app_url: 'https://app.mikairo.co',
    docs_url: 'https://docs.mikairo.co',
    support_email: 'support@mikairo.co',
    contact_whatsapp: null,
    supported_locales: ['es', 'en'],
    tagline: { es: 'Tagline ES', en: 'Tagline EN' },
    summary: { es: 'Resumen ES', en: 'Summary EN' },
    value_proposition: {
      headline: { es: 'Titular ES', en: 'Headline EN' },
      subheadline: { es: 'Subtitular ES', en: 'Subheadline EN' },
      differentiators: [],
      audiences: [],
    },
    announcement: null,
    updated_at: '2026-12-02T00:00:00Z',
  },
  features: [
    {
      code: 'focus_timer',
      category: 'focus',
      status: 'available',
      is_highlighted: true,
      sort_order: 20,
      name: { es: 'Temporizador de enfoque', en: 'Focus timer' },
      summary: { es: 'Resumen enfoque ES', en: 'Focus summary EN' },
      description: { es: 'Desc ES', en: 'Desc EN' },
      docs_path: '/guide/focus',
      updated_at: '2026-12-02T00:00:00Z',
    },
    {
      code: 'unknown_future_feature',
      category: 'other',
      status: 'beta',
      is_highlighted: false,
      sort_order: 99,
      name: { es: 'Otro', en: 'Other' },
      summary: { es: 'Otro', en: 'Other' },
      description: { es: 'Otro', en: 'Other' },
      docs_path: null,
      updated_at: '2026-12-02T00:00:00Z',
    },
  ],
  plans: [],
  faqs: [
    {
      code: 'works_offline',
      category: 'offline',
      surfaces: ['landing', 'docs'],
      sort_order: 10,
      question: { es: '¿Funciona offline?', en: 'Does it work offline?' },
      answer: { es: 'Sí, funciona offline.', en: 'Yes, it works offline.' },
      updated_at: '2026-12-02T00:00:00Z',
    },
  ],
};

function okJson(data: unknown): Response {
  return new Response(JSON.stringify(data), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  clearCatalogCache();
  delete process.env.CATALOG_API_URL;
  vi.restoreAllMocks();
});

describe('fetchCatalog', () => {
  it('returns null when apiUrl is empty', async () => {
    expect(await fetchCatalog('')).toBeNull();
  });

  it('fetches product, features, plans and landing faqs in parallel', async () => {
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith('/api/v1/public/product')) return okJson(SAMPLE_CATALOG.product);
      if (url.endsWith('/api/v1/public/features')) return okJson({ items: SAMPLE_CATALOG.features });
      if (url.endsWith('/api/v1/public/plans')) return okJson({ items: SAMPLE_CATALOG.plans });
      if (url.endsWith('/api/v1/public/faqs?surface=landing')) return okJson({ items: SAMPLE_CATALOG.faqs });
      return new Response(null, { status: 404 });
    });

    const result = await fetchCatalog('http://localhost:8000/', fetcher as typeof fetch);
    expect(result).toEqual(SAMPLE_CATALOG);
    expect(fetcher).toHaveBeenCalledTimes(4);
  });

  it('returns null when product endpoint fails or throws', async () => {
    const failing = vi.fn(async () => new Response(null, { status: 503 }));
    expect(await fetchCatalog('http://localhost:8000', failing as typeof fetch)).toBeNull();

    const throwing = vi.fn(async () => {
      throw new Error('network error');
    });
    expect(await fetchCatalog('http://localhost:8000', throwing as typeof fetch)).toBeNull();
  });

  it('returns empty arrays for non-array list endpoints while keeping product', async () => {
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith('/api/v1/public/product')) return okJson(SAMPLE_CATALOG.product);
      return new Response(null, { status: 500 });
    });

    const result = await fetchCatalog('http://localhost:8000', fetcher as typeof fetch);
    expect(result).toEqual({
      product: SAMPLE_CATALOG.product,
      features: [],
      plans: [],
      faqs: [],
    });
  });
});

describe('loadCatalog', () => {
  it('returns null when CATALOG_API_URL is unset', async () => {
    expect(await loadCatalog()).toBeNull();
  });

  it('caches the response per base URL', async () => {
    process.env.CATALOG_API_URL = 'http://catalog.local';
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/v1/public/product')) return okJson(SAMPLE_CATALOG.product);
      return okJson([]);
    });

    const first = await loadCatalog();
    const second = await loadCatalog();
    expect(first).toBe(second);
    expect(fetchSpy).toHaveBeenCalledTimes(4);
  });
});

describe('mergeCatalogContent', () => {
  it('returns fallback content unchanged when catalog is null', () => {
    const base = getContent('es');
    expect(mergeCatalogContent(base, null, 'es')).toBe(base);
  });

  it('merges localized product, matching feature benefits, and landing faqs', () => {
    const base = getContent('en');
    const merged = mergeCatalogContent(base, SAMPLE_CATALOG, 'en');

    expect(merged.site.footer.description).toBe('Tagline EN');
    expect(merged.landing.meta.description).toBe('Summary EN');
    expect(merged.landing.hero.subtitle).toBe('Subheadline EN');
    expect(merged.landing.benefits.focus.title).toBe('Focus timer');
    expect(merged.landing.benefits.focus.description).toBe('Focus summary EN');
    expect(merged.landing.benefits.focus.cycle).toBe(base.landing.benefits.focus.cycle);
    expect(merged.landing.faq.items).toEqual([
      { id: 'works_offline', question: 'Does it work offline?', answer: 'Yes, it works offline.' },
    ]);
  });

  it('preserves fallback faq items when catalog faqs are empty', () => {
    const base = getContent('es');
    const merged = mergeCatalogContent(base, { ...SAMPLE_CATALOG, faqs: [] }, 'es');
    expect(merged.landing.faq.items).toEqual(base.landing.faq.items);
  });
});

describe('formatPlanAmount', () => {
  it('rounds COP amounts with the locale grouping', () => {
    expect(formatPlanAmount('19900.00', 'COP', 'es')).toBe('$19.900 COP');
    expect(formatPlanAmount('19900.00', 'COP', 'en')).toBe('$19,900 COP');
  });

  it('keeps USD cents only when the amount has them', () => {
    expect(formatPlanAmount('4.00', 'USD', 'en')).toBe('$4 USD');
    expect(formatPlanAmount('4.50', 'USD', 'es')).toBe('$4.50 USD');
  });

  it('returns a non-numeric amount untouched', () => {
    expect(formatPlanAmount('n/a', 'USD', 'en')).toBe('n/a');
  });
});

describe('mergeCatalogContent plans', () => {
  const plan = (overrides: Partial<CatalogPlan>): CatalogPlan => ({
    code: 'free',
    status: 'active',
    is_featured: false,
    sort_order: 0,
    name: { es: 'Gratis', en: 'Free' },
    description: { es: 'Para empezar', en: 'To start' },
    badge: null,
    pricing_mode: 'free',
    prices: [],
    limits: [],
    feature_codes: [],
    cta_label: { es: 'Empezar', en: 'Start' },
    updated_at: '2026-12-02T00:00:00Z',
    ...overrides,
  });

  it('orders plans and keeps only monthly or yearly prices in COP or USD', () => {
    const base = getContent('en');
    const merged = mergeCatalogContent(
      base,
      {
        ...SAMPLE_CATALOG,
        plans: [
          plan({
            code: 'pro',
            sort_order: 2,
            is_featured: true,
            badge: { es: 'Popular', en: 'Popular' },
            pricing_mode: 'paid',
            prices: [
              { currency: 'USD', interval: 'month', amount: '4.00', launch_amount: '2.00' },
              { currency: 'USD', interval: 'one_time', amount: '40.00', launch_amount: null },
              { currency: 'EUR', interval: 'year', amount: '30.00', launch_amount: null },
            ],
            limits: [
              { key: 'habits', value: null, value_type: 'integer', label: { es: 'Habitos', en: 'Habits' } },
              { key: 'export', value: false, value_type: 'boolean', label: { es: 'Exportar', en: 'Export' } },
            ],
          }),
          plan({ sort_order: 1, cta_label: { es: '', en: '' } }),
        ],
      },
      'en',
    );
    const [free, pro] = merged.landing.pricing.plans;
    expect([free.code, pro.code]).toEqual(['free', 'pro']);
    expect(free.ctaLabel).toBe(base.site.cta);
    expect(pro.badge).toBe('Popular');
    expect(pro.isFeatured).toBe(true);
    expect(pro.prices).toEqual([{ currency: 'USD', interval: 'month', amount: '4.00', launchAmount: '2.00' }]);
    expect(pro.limits).toEqual([
      { key: 'habits', included: true, label: 'Habits' },
      { key: 'export', included: false, label: 'Export' },
    ]);
  });
});
