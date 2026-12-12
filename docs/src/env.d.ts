/// <reference types="astro/client" />

interface ImportMetaEnv {
  readonly CATALOG_API_URL?: string;
  readonly PUBLIC_APP_NAME?: string;
  readonly PUBLIC_APP_URL?: string;
  readonly PUBLIC_SUPPORT_EMAIL?: string;
  readonly PUBLIC_CONTACT_WHATSAPP?: string;
  readonly PUBLIC_SITE_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
