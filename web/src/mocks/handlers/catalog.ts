import { http, HttpResponse } from 'msw';
import { env } from '@/app/env/env';

const base = env.apiBaseUrl.replace(/\/+$/, '');

export const catalogHandlers = [
  http.get(`${base}/public/product`, ({ request }) => {
    const lang = new URL(request.url).searchParams.get('lang') === 'en' ? 'en' : 'es';
    return HttpResponse.json({
      slug: 'mikairo',
      name: env.appName,
      availability: 'open',
      waitlist_url: null,
      app_url: 'https://app.kairo.co',
      docs_url: 'https://docs.kairo.co',
      support_email: env.supportEmail || 'contact@luminaw.co',
      contact_whatsapp: null,
      supported_locales: ['es', 'en'],
      tagline:
        lang === 'en'
          ? 'Sustainable habits with real focus and noise-free progress'
          : 'Hábitos sostenibles con foco real y progreso sin ruido',
      summary:
        lang === 'en'
          ? `${env.appName} combines flexible habit tracking, focus sessions and offline-first speed.`
          : `${env.appName} combina seguimiento flexible de hábitos, sesiones de enfoque y funcionamiento offline.`,
      value_proposition: {
        headline: lang === 'en' ? 'Build consistency' : 'Construye constancia',
        subheadline: lang === 'en' ? 'Minimum and target goals.' : 'Metas mínimas y objetivo.',
        differentiators: [],
        audiences: [],
      },
      announcement: null,
      updated_at: '2026-12-02T00:00:00Z',
    });
  }),

  http.get(`${base}/public/parameters`, () =>
    HttpResponse.json({
      privacy_policy_version: 1,
      gamification: {
        coins_per_minimum: 5,
        coins_per_target: 5,
        streak_freeze_price: 100,
        streak_freeze_window_hours: 48,
        streak_freeze_max_available: 3,
        consolidation_periods: 30,
      },
    }),
  ),

  http.get(`${base}/public/plans`, ({ request }) => {
    const lang = new URL(request.url).searchParams.get('lang') === 'en' ? 'en' : 'es';
    return HttpResponse.json({
      items: [
        {
          code: 'free',
          status: 'active',
          is_featured: true,
          sort_order: 10,
          name: lang === 'en' ? 'Free' : 'Gratis',
          description:
            lang === 'en'
              ? 'Everything essential to build sustainable habits.'
              : 'Todo lo esencial para construir hábitos sostenibles.',
          badge: lang === 'en' ? 'Available now' : 'Disponible hoy',
          pricing_mode: 'free',
          prices: [
            { currency: 'COP', interval: 'month', amount: '0.00', launch_amount: null },
            { currency: 'USD', interval: 'month', amount: '0.00', launch_amount: null },
          ],
          limits: [],
          feature_codes: ['habit_tracking', 'focus_timer', 'offline_sync'],
          cta_label: lang === 'en' ? 'Start for free' : 'Empezar gratis',
          updated_at: '2026-12-02T00:00:00Z',
        },
      ],
    });
  }),
];
