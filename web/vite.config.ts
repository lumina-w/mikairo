/// <reference types="vitest/config" />
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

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

execFileSync(process.execPath, [
  join(dirname(process.cwd()), 'ui/scripts/sync-brand-files.mjs'),
  'web',
]);

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  const appName = env.VITE_APP_NAME || 'Mi Kairo';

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
      react(),
      tailwindcss(),
      cspMeta(),
      preloadCriticalFonts(),
      VitePWA({
        registerType: 'prompt',
        injectRegister: false,
        includeAssets: ['brands/favicon.ico', 'brands/*.png', 'theme-init.js', 'robots.txt'],
        manifest: {
          name: appName,
          short_name: appName,
          description: 'Constancia mínima, progreso real.',
          lang: 'es',
          start_url: '/today',
          scope: '/',
          display: 'standalone',
          orientation: 'portrait',
          background_color: '#F7F8FA',
          theme_color: '#0E7C7B',
          icons: [
            { src: '/brands/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
            { src: '/brands/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
            {
              src: '/brands/icon-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
          shortcuts: [
            {
              name: 'Hoy',
              url: '/today',
              icons: [{ src: '/brands/icon-192.png', sizes: '192x192' }],
            },
            {
              name: 'Iniciar sesión de enfoque',
              short_name: 'Sesión',
              url: '/sessions',
              icons: [{ src: '/brands/icon-192.png', sizes: '192x192' }],
            },
          ],
        },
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
