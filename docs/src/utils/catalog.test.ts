import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  clearCatalogCache,
  fetchCatalog,
  loadCatalog,
  resolveAnnouncement,
  resolveGamification,
  resolveProductLinks,
  type DocsCatalogSnapshot,
} from '@/utils/catalog';
import { APP_URL, GAMIFICATION, SUPPORT_EMAIL } from '@/utils/constants';

const SAMPLE_SNAPSHOT: DocsCatalogSnapshot = {
  product: {
    slug: 'app',
    name: 'App',
    availability: 'open',
    waitlist_url: null,
    app_url: 'https://app.example.com',
    docs_url: 'https://docs.example.com',
    support_email: 'help@example.com',
    contact_whatsapp: '573001112233',
    supported_locales: ['es', 'en'],
    tagline: { es: 'Tagline ES', en: 'Tagline EN' },
    summary: { es: 'Resumen ES', en: 'Summary EN' },
    announcement: {
      is_active: true,
      text: { es: 'Aviso activo', en: 'Active notice' },
      cta_label: { es: 'Ver', en: 'View' },
      cta_url: 'https://app.example.com/news',
    },
    updated_at: '2026-12-02T00:00:00Z',
  },
  parameters: {
    privacy_policy_version: 2,
    gamification: {
      coins_per_minimum: 10,
      coins_per_target: 15,
      streak_freeze_price: 200,
      streak_freeze_window_hours: 24,
      streak_freeze_max_available: 5,
      consolidation_periods: 45,
    },
  },
  plans: [],
  faqs: [],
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

  it('fetches product, parameters, plans and docs faqs', async () => {
    const fetcher = vi.fn(async (input: string | URL | Request) => {
      const url = String(input);
      if (url.endsWith('/api/v1/public/product')) return okJson(SAMPLE_SNAPSHOT.product);
      if (url.endsWith('/api/v1/public/parameters')) return okJson(SAMPLE_SNAPSHOT.parameters);
      if (url.endsWith('/api/v1/public/plans')) return okJson({ items: SAMPLE_SNAPSHOT.plans });
      if (url.endsWith('/api/v1/public/faqs?surface=docs'))
        return okJson({ items: SAMPLE_SNAPSHOT.faqs });
      return new Response(null, { status: 404 });
    });

    const result = await fetchCatalog('http://localhost:8000/', fetcher as typeof fetch);
    expect(result).toEqual(SAMPLE_SNAPSHOT);
    expect(fetcher).toHaveBeenCalledTimes(4);
  });

  it('returns null when both product and parameters fail', async () => {
    const failing = vi.fn(async () => new Response(null, { status: 503 }));
    expect(await fetchCatalog('http://localhost:8000', failing as typeof fetch)).toBeNull();

    const throwing = vi.fn(async () => {
      throw new Error('offline');
    });
    expect(await fetchCatalog('http://localhost:8000', throwing as typeof fetch)).toBeNull();
  });
});

describe('loadCatalog', () => {
  it('returns null when CATALOG_API_URL is unset', async () => {
    expect(await loadCatalog()).toBeNull();
  });

  it('caches the response per base URL', async () => {
    process.env.CATALOG_API_URL = 'http://catalog.local';
    const spy = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.endsWith('/api/v1/public/parameters')) return okJson(SAMPLE_SNAPSHOT.parameters);
      return new Response(null, { status: 404 });
    });

    const first = await loadCatalog();
    const second = await loadCatalog();
    expect(first).toBe(second);
    expect(spy).toHaveBeenCalledTimes(4);
  });
});

describe('resolvers', () => {
  it('falls back to static GAMIFICATION and product constants when catalog is null', () => {
    expect(resolveGamification(null)).toEqual(GAMIFICATION);
    const links = resolveProductLinks(null);
    expect(links.appUrl).toBe(APP_URL);
    expect(links.supportEmail).toBe(SUPPORT_EMAIL);
    expect(links.whatsappHref('es')).toContain('https://wa.me/');
    expect(resolveAnnouncement(null, 'es')).toBeNull();
  });

  it('uses live parameters, product links and active announcement when available', () => {
    expect(resolveGamification(SAMPLE_SNAPSHOT)).toEqual({
      coinsPerMinimum: 10,
      coinsPerTarget: 15,
      freezePrice: 200,
      freezeWindowHours: 24,
      freezeMaxAvailable: 5,
      consolidation: 45,
    });

    const links = resolveProductLinks(SAMPLE_SNAPSHOT);
    expect(links.appUrl).toBe('https://app.example.com');
    expect(links.supportEmail).toBe('help@example.com');
    expect(links.whatsappHref('en')).toContain('https://wa.me/573001112233?text=');

    expect(resolveAnnouncement(SAMPLE_SNAPSHOT, 'en')).toEqual({
      text: 'Active notice',
      ctaLabel: 'View',
      ctaUrl: 'https://app.example.com/news',
    });
  });

  it('returns null announcement when inactive', () => {
    const inactive: DocsCatalogSnapshot = {
      ...SAMPLE_SNAPSHOT,
      product: {
        ...SAMPLE_SNAPSHOT.product!,
        announcement: {
          is_active: false,
          text: { es: 'Inactivo', en: 'Inactive' },
          cta_label: null,
          cta_url: null,
        },
      },
    };
    expect(resolveAnnouncement(inactive, 'es')).toBeNull();
  });
});
