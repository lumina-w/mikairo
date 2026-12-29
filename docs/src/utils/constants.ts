// Single source of truth for site-wide constants and the navigation tree.
//   GROUPS -> Sidebar / BottomSheet / home page / prev-next pager (order = reading order)
// Each page id in GROUPS is a file in src/content/guide/<lang>/<id>.mdx for every
// language in LANGS (checked by constants.test.ts).

/** Languages of the guide, in the order of the language switch. */
export const LANGS = ['es', 'en'] as const;
export type Lang = (typeof LANGS)[number];
export const DEFAULT_LANG: Lang = 'es';

/** BCP 47 tag of each language, for <html lang>, hreflang and Intl. */
export const LOCALE: Record<Lang, string> = { es: 'es-CO', en: 'en' };

// Public values of api/docs/VARIABLES.md, read at build time. The product name is never
// written anywhere else in the site (APP_NAME rule): components and pages read
// APP_NAME, MDX prose uses <AppName /> and frontmatter uses the {app} placeholder.
const env = import.meta.env;
export const APP_NAME: string = env.PUBLIC_APP_NAME || 'Mi Kairo';
export const APP_URL: string = env.PUBLIC_APP_URL || 'https://app.mikairo.co';
export const SUPPORT_EMAIL: string = env.PUBLIC_SUPPORT_EMAIL || 'contact@luminaw.co';
export const CONTACT_WHATSAPP: string = env.PUBLIC_CONTACT_WHATSAPP || '573108283088';

/** Prefilled WhatsApp text, built from the product name (WHATSAPP_DEFAULT_MESSAGE). */
export const WHATSAPP_MESSAGE: Record<Lang, string> = {
  es: `Quiero saber más sobre ${APP_NAME}`,
  en: `I want to know more about ${APP_NAME}`,
};
export const waLink = (lang: Lang): string =>
  `https://wa.me/${CONTACT_WHATSAPP}?text=${encodeURIComponent(WHATSAPP_MESSAGE[lang])}`;

/** Replaces the {app} placeholder of frontmatter titles and summaries. */
export const withApp = (text: string): string => text.replaceAll('{app}', APP_NAME);

/**
 * Gamification values the guide quotes (server settings of api/docs/VARIABLES.md, rules R8,
 * R18 and R19). Change them here and in the pages that quote them when VARIABLES.md
 * changes.
 */
export const GAMIFICATION = {
  coinsPerMinimum: 5,
  coinsPerTarget: 5,
  freezePrice: 100,
  freezeMaxAvailable: 3,
  freezeWindowHours: 48,
  consolidation: 30,
} as const;

/** Date the guide content was last reviewed against the product (ISO). */
export const LAST_REVIEWED = '2026-12-24';

export interface NavGroup {
  id: string;
  label: Record<Lang, string>;
  /** Lucide icon name without the `lucide:` prefix. */
  icon: string;
  /** Page ids (`<group>/<slug>`), in reading order. Slugs are stable English ids. */
  pages: string[];
}

export const GROUPS: NavGroup[] = [
  {
    id: 'get-started',
    label: { es: 'Empezar', en: 'Get started' },
    icon: 'rocket',
    pages: [
      'get-started/what-is',
      'get-started/create-account',
      'get-started/sign-in',
      'get-started/verify-email',
      'get-started/onboarding',
      'get-started/install-app',
      'get-started/tour',
    ],
  },
  {
    id: 'habits',
    label: { es: 'Hábitos', en: 'Habits' },
    icon: 'list-checks',
    pages: [
      'habits/create',
      'habits/kinds',
      'habits/measure',
      'habits/frequency',
      'habits/check-ins',
      'habits/reminders',
      'habits/categories',
      'habits/archive',
      'habits/edit-delete',
    ],
  },
  {
    id: 'vision',
    label: { es: 'Visión', en: 'Vision' },
    icon: 'telescope',
    pages: [
      'vision/checkpoints',
      'vision/tasks',
      'vision/routine',
      'vision/savings',
      'vision/quarterly-review',
    ],
  },
  {
    id: 'goals',
    label: { es: 'Metas', en: 'Goals' },
    icon: 'goal',
    pages: ['goals/create', 'goals/follow-and-close'],
  },
  {
    id: 'days',
    label: { es: 'Tu día y tu semana', en: 'Your day and week' },
    icon: 'calendar-days',
    pages: [
      'days/today',
      'days/week',
      'days/calendar',
      'days/streaks',
      'days/at-risk',
      'days/milestones',
    ],
  },
  {
    id: 'sessions',
    label: { es: 'Sesiones y cronómetro', en: 'Sessions and stopwatch' },
    icon: 'timer',
    pages: [
      'sessions/start',
      'sessions/timer',
      'sessions/manual-time',
      'sessions/focus-setups',
      'sessions/stopwatch',
    ],
  },
  {
    id: 'google-calendar',
    label: { es: 'Google Calendar', en: 'Google Calendar' },
    icon: 'calendar-check',
    pages: [
      'google-calendar/connect',
      'google-calendar/choose-calendars',
      'google-calendar/link-habits',
      'google-calendar/sync',
      'google-calendar/missing-blocks',
    ],
  },
  {
    id: 'coins',
    label: { es: 'Monedas y protectores', en: 'Coins and shields' },
    icon: 'coins',
    pages: ['coins/coins', 'coins/streak-shield'],
  },
  {
    id: 'progress',
    label: { es: 'Reportes', en: 'Reports' },
    icon: 'chart-column',
    pages: ['progress/reports'],
  },
  {
    id: 'data',
    label: { es: 'Tus datos', en: 'Your data' },
    icon: 'database',
    pages: ['data/offline', 'data/sync-report', 'data/export'],
  },
  {
    id: 'account',
    label: { es: 'Cuenta y privacidad', en: 'Account and privacy' },
    icon: 'user-cog',
    pages: [
      'account/settings',
      'account/notifications',
      'account/security',
      'account/privacy',
      'account/delete-account',
    ],
  },
  {
    id: 'plans',
    label: { es: 'Planes', en: 'Plans' },
    icon: 'badge-check',
    pages: ['plans/overview'],
  },
  {
    id: 'reference',
    label: { es: 'Referencia', en: 'Reference' },
    icon: 'book-open',
    pages: ['reference/faq', 'reference/messages', 'reference/glossary'],
  },
];

export const ALL_PAGE_IDS: string[] = GROUPS.flatMap((g) => g.pages);

export const isLang = (value: string | undefined): value is Lang =>
  (LANGS as readonly string[]).includes(value ?? '');

export const groupOf = (pageId: string): NavGroup | undefined =>
  GROUPS.find((g) => g.pages.includes(pageId));

/** Previous and next page ids in reading order, or null at the ends. */
export function neighbours(pageId: string): { prev: string | null; next: string | null } {
  const i = ALL_PAGE_IDS.indexOf(pageId);
  return {
    prev: i > 0 ? ALL_PAGE_IDS[i - 1] : null,
    next: i >= 0 && i < ALL_PAGE_IDS.length - 1 ? ALL_PAGE_IDS[i + 1] : null,
  };
}

/** URL of a guide page (or of the home page of a language when no id is given). */
export const pageUrl = (lang: Lang, pageId?: string): string =>
  pageId ? `/${lang}/${pageId}/` : `/${lang}/`;

/** The same path in another language: swaps the leading language segment. */
export function switchLang(pathname: string, to: Lang): string {
  const parts = pathname.split('/');
  if (isLang(parts[1])) {
    parts[1] = to;
    return parts.join('/');
  }
  return pageUrl(to);
}

/** Language of a URL path (`/en/...` -> `en`), the default language otherwise. */
export function langFromPath(pathname: string): Lang {
  const first = pathname.split('/')[1];
  return isLang(first) ? first : DEFAULT_LANG;
}

/** Splits a content entry id (`es/habits/create`) into its language and page id. */
export function splitEntryId(entryId: string): { lang: Lang; pageId: string } {
  const [first, ...rest] = entryId.split('/');
  if (!isLang(first)) throw new Error(`Guide entry outside a language folder: ${entryId}`);
  return { lang: first, pageId: rest.join('/') };
}

/** Long date in the language of the page: "10 de noviembre de 2026", "November 10, 2026". */
export function longDate(iso: string, lang: Lang): string {
  const [y, m, d] = iso.split('-').map(Number);
  return new Intl.DateTimeFormat(LOCALE[lang], {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(y, m - 1, d)));
}
