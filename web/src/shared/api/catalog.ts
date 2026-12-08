import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { env } from '@/app/env/env';
import { networkError, toApiError } from '@/shared/api/problem';
import { queryKeys } from '@/shared/api/query-keys';

export type CatalogLang = 'es' | 'en';

export interface PublicAnnouncement {
  is_active: boolean;
  text: string;
  cta_label: string | null;
  cta_url: string | null;
}

export interface PublicProduct {
  slug: string;
  name: string;
  availability: string;
  waitlist_url: string | null;
  app_url: string;
  docs_url: string;
  support_email: string;
  contact_whatsapp: string | null;
  supported_locales: string[];
  tagline: string;
  summary: string;
  value_proposition: {
    headline: string;
    subheadline: string;
    differentiators: { code: string; title: string; description: string }[];
    audiences: { code: string; title: string; description: string }[];
  };
  announcement: PublicAnnouncement | null;
  updated_at: string;
}

export interface PublicParameters {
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

export interface PublicPlan {
  code: string;
  status: string;
  is_featured: boolean;
  sort_order: number;
  name: string;
  description: string;
  badge: string | null;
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
    label: string;
  }[];
  feature_codes: string[];
  cta_label: string;
  updated_at: string;
}

function normalizeLang(language: string | undefined): CatalogLang {
  return language?.toLowerCase().startsWith('en') ? 'en' : 'es';
}

async function fetchPublicJson<T>(path: string, signal?: AbortSignal): Promise<T> {
  const base = env.apiBaseUrl.replace(/\/+$/, '');
  let response: Response;
  try {
    response = await fetch(`${base}${path}`, {
      headers: { Accept: 'application/json' },
      signal,
    });
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') throw cause;
    throw networkError(cause);
  }
  if (!response.ok) {
    const body: unknown = await response.json().catch(() => undefined);
    throw toApiError(body, response);
  }
  return (await response.json()) as T;
}

const CATALOG_STALE_TIME_MS = 60 * 60 * 1000;

export function publicProductQueryOptions(lang: CatalogLang) {
  return {
    queryKey: queryKeys.catalog.product(lang),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchPublicJson<PublicProduct>(`/public/product?lang=${lang}`, signal),
    staleTime: CATALOG_STALE_TIME_MS,
  };
}

export function publicParametersQueryOptions() {
  return {
    queryKey: queryKeys.catalog.parameters(),
    queryFn: ({ signal }: { signal: AbortSignal }) =>
      fetchPublicJson<PublicParameters>('/public/parameters', signal),
    staleTime: CATALOG_STALE_TIME_MS,
  };
}

export function publicPlansQueryOptions(lang: CatalogLang) {
  return {
    queryKey: queryKeys.catalog.plans(lang),
    queryFn: async ({ signal }: { signal: AbortSignal }) => {
      const data = await fetchPublicJson<{ items: PublicPlan[] }>(
        `/public/plans?lang=${lang}`,
        signal,
      );
      return data.items;
    },
    staleTime: CATALOG_STALE_TIME_MS,
  };
}

export function usePublicProduct() {
  const { i18n } = useTranslation();
  return useQuery(publicProductQueryOptions(normalizeLang(i18n.language)));
}

export function usePublicParameters() {
  return useQuery(publicParametersQueryOptions());
}

export function usePublicPlans() {
  const { i18n } = useTranslation();
  return useQuery(publicPlansQueryOptions(normalizeLang(i18n.language)));
}
