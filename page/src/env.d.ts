interface ImportMetaEnv {
  readonly CATALOG_API_URL?: string;
  readonly PUBLIC_APP_NAME?: string;
  readonly PUBLIC_SITE_URL?: string;
  readonly PUBLIC_APP_URL?: string;
  readonly PUBLIC_SUPPORT_EMAIL?: string;
  readonly PUBLIC_WAITLIST_URL?: string;
  readonly PUBLIC_ANALYTICS_ID?: string;
  readonly CONTACT_WHATSAPP?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
