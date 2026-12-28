import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import { PATHS } from '@/utils/routes.ts';

// Config runs in Node at build time, not through Vite, so it reads process.env
// directly rather than import.meta.env.
const SITE_URL = process.env.PUBLIC_SITE_URL || 'https://mikairo.co';

execFileSync(process.execPath, [join(dirname(process.cwd()), 'ui/scripts/sync-brand-files.mjs'), 'page']);

export default defineConfig({
  output: 'static',
  trailingSlash: 'always',
  site: SITE_URL,
  // Class strategy so a `class` passed to a child component carries the
  // parent's scope and parent styles can position atoms.
  scopedStyleStrategy: 'class',
  build: {
    // External CSS and JS only: the CSP allows 'self' and no inline code.
    inlineStylesheets: 'never',
  },
  vite: {
    build: { assetsInlineLimit: 0 },
  },
  integrations: [
    sitemap({
      filter: (page) => !page.endsWith('/404/'),
      // Pair each page with its translation (slugs differ per locale).
      serialize(item) {
        const path = new URL(item.url).pathname;
        const key = Object.keys(PATHS.es).find((k) => PATHS.es[k] === path || PATHS.en[k] === path);
        if (key) {
          item.links = [
            { lang: 'es', url: new URL(PATHS.es[key], SITE_URL).href },
            { lang: 'en', url: new URL(PATHS.en[key], SITE_URL).href },
            { lang: 'x-default', url: new URL(PATHS.es[key], SITE_URL).href },
          ];
        }
        return item;
      },
    }),
  ],
  devToolbar: { enabled: false },
});
