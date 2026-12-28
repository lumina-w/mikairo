/**
 * Single source for names, contact data and external links.
 * Build-time values come from the environment (see `.env.example`); the
 * fallbacks are the production values so a plain `pnpm build` works.
 */
const env = import.meta.env;

export const APP_NAME: string = env.PUBLIC_APP_NAME || 'Mi Kairo';
export const SITE_URL: string = (env.PUBLIC_SITE_URL || 'https://mikairo.co').replace(/\/+$/, '');
export const APP_URL: string | undefined =
  (env.PUBLIC_APP_URL || (env.DEV ? 'http://localhost:5175' : '')).replace(/\/+$/, '') || undefined;
export const SUPPORT_EMAIL: string = env.PUBLIC_SUPPORT_EMAIL || 'contact@luminaw.co';
export const WAITLIST_URL = '#lista-espera';
/** External form of the waitlist section while the lead API is not configured. */
export const WAITLIST_FORM_URL = 'https://forms.gle/iwtG1UefpFyMf36N7';
export const ANALYTICS_ID: string = env.PUBLIC_ANALYTICS_ID || '';

/** Digits only, with the country code. */
export const WHATSAPP_NUMBER: string = (env.CONTACT_WHATSAPP || '573108283088').replace(/\D/g, '');

/** No legal suffix: the company is not incorporated yet. */
export const COMPANY_NAME = 'Lúmina W';
export const COMPANY_SHORT_NAME = 'Lúmina W';
export const COMPANY_URL = 'https://luminaw.co';
export const COMPANY_LOCATION = 'Antioquia, Colombia';
export const DOCS_URL = 'https://docs.mikairo.co';

export const FOUNDER = {
  name: 'Valentina Ramírez',
  shortName: 'Valentina',
  handle: '@wavival',
  portfolioUrl: 'https://wavival.dev',
  portfolioHost: 'wavival.dev',
} as const;

/**
 * Set on the day the site is published. While empty, the legal pages render
 * the variable name as a highlighted placeholder, as in the design.
 */
export const LEGAL_EFFECTIVE_DATE = '';

/** `wa.me` link with a prefilled message, encoded like the design links. */
export function waLink(message: string, number: string = WHATSAPP_NUMBER): string {
  const text = encodeURIComponent(message).replace(/'/g, '%27');
  return `https://wa.me/${number}?text=${text}`;
}

/** `573108283088` -> `+57 310 828 3088` (Colombian mobile format). */
export function formatPhone(number: string = WHATSAPP_NUMBER): string {
  const m = /^(57)(\d{3})(\d{3})(\d{4})$/.exec(number);
  return m ? `+${m[1]} ${m[2]} ${m[3]} ${m[4]}` : `+${number}`;
}
