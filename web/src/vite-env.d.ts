/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_APP_NAME?: string;
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_DEFAULT_LANGUAGE?: string;
  readonly VITE_SUPPORT_EMAIL?: string;
  readonly VITE_PRIVACY_POLICY_URL?: string;
  readonly VITE_MOCKS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

/** Fingerprint of the generated API types (vite.config.ts). */
declare module 'virtual:contract-hash' {
  const hash: string;
  export default hash;
}

/** package.json version, used as the cache buster and shown in Settings. */
declare const __APP_VERSION__: string;
