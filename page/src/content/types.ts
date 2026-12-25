import type { Locale } from '@utils/routes';

export interface PageMeta {
  title: string;
  description: string;
}

export interface Labelled {
  label: string;
  value: string;
}

export interface PricingPlanPrice {
  currency: 'COP' | 'USD';
  interval: 'month' | 'year';
  amount: string;
  launchAmount: string | null;
}

export interface PricingPlanLimit {
  key: string;
  included: boolean;
  label: string;
}

export interface PricingPlan {
  code: string;
  name: string;
  description: string;
  badge: string | null;
  isFeatured: boolean;
  pricingMode: string;
  prices: PricingPlanPrice[];
  limits: PricingPlanLimit[];
  ctaLabel: string;
}

/** Shared chrome: header, footer, cookie consent and the waitlist CTA. */
export interface SiteContent {
  locale: Locale;
  cta: string;
  ctaAria: string;
  login: string;
  loginAria: string;
  skipToContent: string;
  /** Alt text of the share card (`public/social-card-<locale>.png`). */
  shareCardAlt: string;
  home: string;
  langLabel: string;
  toDark: string;
  toLight: string;
  header: {
    navLabel: string;
    openMenu: string;
    closeMenu: string;
    darkMode: string;
  };
  footer: {
    description: string;
    small: string;
    columns: { product: string; company: string; contact: string };
    productLinks: { howItWorks: string; benefits: string; whatsNext: string; faq: string; docs: string };
    companyLinks: { about: string; why: string; contact: string };
    whatsappMessage: string;
    copyright: string;
    legalLabel: string;
    legal: { privacy: string; terms: string; dataProtection: string; cookies: string };
  };
  cookies: {
    bannerLabel: string;
    bannerText: string;
    policy: string;
    accept: string;
    reject: string;
    configure: string;
    title: string;
    /** Body of the panel opened from the banner. */
    bannerBody: string;
    /** Body of the panel opened from the footer. */
    footerBody: string;
    necessary: string;
    necessaryDesc: string;
    analytics: string;
    analyticsDesc: string;
    save: string;
    rejectAll: string;
    backToNotice: string;
    close: string;
  };
}

export interface LandingContent {
  meta: PageMeta;
  /** Section ids, localized (also the targets of the header and footer links). */
  ids: { howItWorks: string; benefits: string; pricing: string; whatsNext: string; faq: string; founder: string };
  nav: { howItWorks: string; benefits: string; pricing: string; whatsNext: string; faq: string };
  hero: {
    titleLead: string;
    titleHighlight: string;
    subtitle: string;
    support: string;
  };
  mockup: {
    today: string;
    date: string;
    summary: string;
    water: string;
    health: string;
    read: string;
    learning: string;
    proposal: string;
    startSession: string;
    inProgress: string;
    minMet: string;
    goalMet: string;
    valueBefore: string;
    valueAfter: string;
    target: string;
    sidebar: string[];
    dashboard: string;
    week: string;
    kpis: Labelled[];
    heatTitle: string;
    planTitle: string;
    plan: Labelled[];
  };
  problems: { title: string; items: string[] };
  howItWorks: {
    title: string;
    optional: string;
    steps: { title: string; description: string; optional?: boolean }[];
  };
  benefits: {
    eyebrow: string;
    title: string;
    minimum: { title: string; description: string; minLabel: string; goalLabel: string };
    planned: { title: string; description: string; legendPlanned: string; legendSession: string; legendManual: string };
    focus: { title: string; description: string; label: string; cycle: string };
    quit: {
      title: string;
      description: string;
      habit: string;
      category: string;
      cleanDays: string;
      cleanDay: string;
      relapse: string;
    };
    offline: { title: string; description: string; offline: string; unsynced: string; synced: string };
    streaks: { title: string; description: string; days: string; shieldTitle: string; shieldDesc: string };
    report: { title: string; description: string; yourWeek: string; days: string[]; rows: Labelled[] };
  };
  differentiator: {
    title: string;
    description: string;
    points: string[];
    heatTitle: string;
    heatRange: string;
    heatTip: string;
    heatAria: string;
    less: string;
    more: string;
  };
  forWho: { title: string; items: string[] };
  founder: {
    photoPlaceholder: string;
    photoAlt: string;
    role: string;
    eyebrow: string;
    titleBefore: string;
    titleMiddle: string;
    titleHighlight: string;
    body: string;
    bodyStrong: string;
    quote: string;
    signature: string;
    whoamiRole: string;
    portfolio: string;
    portfolioAria: string;
  };
  whatsNext: {
    badge: string;
    title: string;
    description: string;
    cta: string;
    ctaAria: string;
    flow: Labelled[];
  };
  pricing: {
    eyebrow: string;
    title: string;
    subtitle: string;
    monthly: string;
    yearly: string;
    yearlyBadge: string;
    freeLabel: string;
    perMonth: string;
    perYear: string;
    regularPrefix: string;
    billingAria: string;
    currencyAria: string;
    includedLabel: string;
    excludedLabel: string;
    plans: PricingPlan[];
  };
  waitlist: { points: string[]; support: string };
  faq: { title: string; items: { id: string; question: string; answer: string }[] };
  closing: { lead: string; highlight: string };
}

export interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  /** Key/value facts; `placeholder` marks a value still pending. */
  fields?: { label: string; value: string; placeholder?: boolean }[];
  items?: string[];
  steps?: { title: string; description: string }[];
}

export interface LegalContent {
  meta: PageMeta;
  crumb: string;
  title: string;
  updated: string;
  law?: string;
  /** "In force since" label; the date itself comes from LEGAL_EFFECTIVE_DATE. */
  since?: string;
  intro: string;
  toc: string;
  help: string;
  sections: LegalSection[];
}

export interface NotFoundContent {
  meta: PageMeta;
  code: string;
  title: string;
  description: string;
  back: string;
}
