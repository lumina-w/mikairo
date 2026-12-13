import { defineConfig } from 'astro/config';
import icon from 'astro-icon';
import mdx from '@astrojs/mdx';
import sitemap from '@astrojs/sitemap';

// Config runs in Node at build time, not through Vite, so it reads process.env
// directly rather than import.meta.env. DOCS_DOMAIN in api/docs/VARIABLES.md.
const SITE_URL = process.env.PUBLIC_SITE_URL || 'https://docs.mikairo.co';

export default defineConfig({
  output: 'static',
  trailingSlash: 'always',
  integrations: [
    icon({ include: { lucide: ['*'] } }),
    mdx(),
    sitemap({
      i18n: { defaultLocale: 'es', locales: { es: 'es-CO', en: 'en' } },
    }),
  ],
  site: SITE_URL,
  devToolbar: { enabled: false },
});
