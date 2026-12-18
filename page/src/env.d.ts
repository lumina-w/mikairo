interface ImportMetaEnv {
  readonly CATALOG_API_URL?: string;
  readonly PUBLIC_APP_NAME?: string;
  readonly PUBLIC_SITE_URL?: string;
  readonly PUBLIC_APP_URL?: string;
  readonly PUBLIC_SUPPORT_EMAIL?: string;
  readonly PUBLIC_LEAD_API_URL?: string;
  readonly PUBLIC_LEAD_SITE_ORIGIN?: string;
  readonly PUBLIC_TURNSTILE_SITE_KEY?: string;
  readonly PUBLIC_TURNSTILE_SCRIPT_URL?: string;
  readonly PUBLIC_ANALYTICS_ID?: string;
  readonly CONTACT_WHATSAPP?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
