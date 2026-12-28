/// <reference types="vitest/config" />
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { buildManifest, manifestCopyOf, type WebAppManifest } from './src/features/pwa/manifest';

/**
 * Content Security Policy for the production build. The reverse proxy sends
 * the same policy as a header (api/docs/security.md); the meta tag is defense in
 * depth for any host that serves the static files without it. No inline
 * script or style and no third-party origin: fonts are self-hosted.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://accounts.google.com",
].join('; ');

function cspMeta(): Plugin {
  return {
    name: 'kairo-csp-meta',
    apply: 'build',
    transformIndexHtml() {
      return [
        {
          tag: 'meta',
          attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP },
          injectTo: 'head-prepend',
        },
      ];
    },
  };
}

/** Preloads the two font files the first paint needs (Inter 400 and Plus Jakarta Sans 700, latin). */
function preloadCriticalFonts(): Plugin {
  const critical = [
    /inter-latin-400-normal.*\.woff2$/,
    /plus-jakarta-sans-latin-700-normal.*\.woff2$/,
  ];
  return {
    name: 'kairo-preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler(_html, ctx) {
        const files = Object.keys(ctx.bundle ?? {});
        return files
          .filter((file) => critical.some((pattern) => pattern.test(file)))
          .map((file) => ({
            tag: 'link',
            attrs: {
              rel: 'preload',
              href: `/${file}`,
              as: 'font',
              type: 'font/woff2',
              crossorigin: '',
            },
            injectTo: 'head' as const,
          }));
      },
    },
  };
}

/** Fills %VITE_APP_NAME% in index.html with the same fallback the app uses. */
function appNameInHtml(appName: string): Plugin {
  return {
    name: 'kairo-app-name',
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replaceAll('%VITE_APP_NAME%', appName),
    },
  };
}

/**
 * Serves the manifest and its link in development too, as vite-plugin-pwa does in the build, so
 * the end-to-end tests check the same manifest (flow 20, decision 7). The service worker stays
 * off in development: the mocks run their own.
 */
function devManifest(manifest: WebAppManifest): Plugin {
  return {
    name: 'kairo-dev-manifest',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/manifest.webmanifest', (_request, response) => {
        response.setHeader('Content-Type', 'application/manifest+json');
        response.end(JSON.stringify(manifest));
      });
    },
    transformIndexHtml: () => [
      { tag: 'link', attrs: { rel: 'manifest', href: '/manifest.webmanifest' }, injectTo: 'head' },
    ],
  };
}

/**
 * `virtual:contract-hash`: a fingerprint of the generated API types, so the persisted cache is
 * dropped when the shape of its data changes even if the version does not. The file is watched, so
 * a running dev server sees the change too.
 */
function contractHash(): Plugin {
  const id = 'virtual:contract-hash';
  const file = fileURLToPath(new URL('./src/shared/api/schema.gen.ts', import.meta.url));
  return {
    name: 'kairo-contract-hash',
    resolveId: (source) => (source === id ? `\0${id}` : undefined),
    load(source) {
      if (source !== `\0${id}`) return undefined;
      this.addWatchFile(file);
      const hash = createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 12);
      return `export default ${JSON.stringify(hash)};`;
    },
  };
}

execFileSync(process.execPath, [
  join(dirname(process.cwd()), 'ui/scripts/sync-brand-files.mjs'),
  'web',
]);

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const appName = env.VITE_APP_NAME || 'Mi Kairo';
  const lang = env.VITE_DEFAULT_LANGUAGE === 'en' ? 'en' : 'es';
  const common: unknown = JSON.parse(
    readFileSync(new URL(`./src/shared/i18n/extra/${lang}/common.json`, import.meta.url), 'utf8'),
  );
  const manifest = buildManifest(appName, lang, manifestCopyOf(common));

  const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
    version: string;
  };

  return {
    define: { __APP_VERSION__: JSON.stringify(pkg.version) },
    resolve: {
      alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
      // @mikairo/ui resolves its peers from its own folder; one copy of each for the whole app.
      dedupe: ['react', 'react-dom', 'lucide-react'],
    },
    plugins: [
      appNameInHtml(appName),
      contractHash(),
      react(),
      tailwindcss(),
      cspMeta(),
      preloadCriticalFonts(),
      devManifest(manifest),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['brands/favicon.ico', 'brands/*.png', 'theme-init.js', 'robots.txt'],
        manifest,
        workbox: {
          globPatterns: ['**/*.{js,css,html,woff2,svg,png,webmanifest}'],
          navigateFallback: '/index.html',
          navigateFallbackDenylist: [/^\/api\//, /^\/mockServiceWorker\.js$/],
          // Authenticated API responses are never cached by the service worker:
          // offline data comes from IndexedDB, wiped on logout.
          runtimeCaching: [],
          cleanupOutdatedCaches: true,
        },
        devOptions: { enabled: false },
      }),
    ],
    // Port and host of the registry (environment standard): inside a container
    // the server listens on every interface; Compose publishes 127.0.0.1 only.
    // The library is a linked workspace package built with one file per module, so a page asks
    // for some 240 of them. The server Playwright starts (E2E_PREBUNDLE_UI) bundles it once, or
    // parallel workers on a busy machine wait past the expect timeout; the dev server keeps it
    // unbundled so a rebuild of `ui` shows up without a restart.
    ...(process.env.E2E_PREBUNDLE_UI ? { optimizeDeps: { include: ['@mikairo/ui'] } } : {}),
    server: {
      host: '0.0.0.0',
      port: 5174,
      strictPort: true,
      proxy: env.VITE_DEV_API_PROXY
        ? { '/api': { target: env.VITE_DEV_API_PROXY, changeOrigin: false } }
        : undefined,
    },
    build: {
      target: 'es2022',
      sourcemap: false,
      cssCodeSplit: true,
    },
    test: {
      environment: 'jsdom',
      // Node's Request needs absolute URLs, so jsdom runs on the registry origin.
      environmentOptions: { jsdom: { url: 'http://app.mikairo.localhost:5174/' } },
      env: { VITE_API_BASE_URL: 'http://app.mikairo.localhost:5174/api/v1', VITE_MOCKS: '' },
      globals: false,
      setupFiles: ['./src/test/setup.ts'],
      include: ['src/**/*.test.{ts,tsx}'],
      css: false,
      restoreMocks: true,
      // Form tests type whole passphrases and walk several steps; on a busy machine they outlast
      // the 5 s default, so the suite failed at random. Waits for the DOM get 3 s (setup.ts).
      testTimeout: 15000,
      coverage: {
        provider: 'v8',
        include: [
          'src/shared/lib/**',
          'src/shared/offline/**',
          'src/**/use-*.ts',
          'src/**/hooks/**',
        ],
        exclude: ['**/*.test.*', '**/*.stories.*', '**/*.gen.ts'],
        thresholds: { lines: 80, functions: 80, branches: 75, statements: 80 },
      },
    },
  };
});
