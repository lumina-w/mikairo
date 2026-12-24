/**
 * The web app manifest (flow 20, decision 2). Built at build time by `vite.config.ts` from
 * `VITE_APP_NAME` and the default language's translations (`pwa.manifest` of the `common`
 * namespace), so it imports nothing from the app.
 */

export interface ManifestCopy {
  description: string;
  shortcuts: { today: string; focus: string; focusShort: string; stopwatch: string };
}

export interface ManifestIcon {
  src: string;
  sizes: string;
  type?: string;
  purpose?: 'any' | 'maskable';
}

export interface WebAppManifest {
  name: string;
  short_name: string;
  description: string;
  lang: string;
  start_url: string;
  scope: string;
  display: 'standalone';
  background_color: string;
  theme_color: string;
  icons: ManifestIcon[];
  shortcuts: { name: string; short_name?: string; url: string; icons: ManifestIcon[] }[];
}

/** Reads `pwa.manifest` out of a parsed `common.json`; fails the build when a string is missing. */
export function manifestCopyOf(common: unknown): ManifestCopy {
  const copy = (common as { pwa?: { manifest?: Partial<ManifestCopy> } }).pwa?.manifest;
  const shortcuts = copy?.shortcuts;
  if (
    !copy?.description ||
    !shortcuts?.today ||
    !shortcuts.focus ||
    !shortcuts.focusShort ||
    !shortcuts.stopwatch
  )
    throw new Error('common.json lacks pwa.manifest strings');
  return { description: copy.description, shortcuts };
}

const shortcutIcon: ManifestIcon[] = [{ src: '/brands/icon-192.png', sizes: '192x192' }];

/**
 * No `orientation`: tablets and desktops use landscape too. The installed app opens on Today, with
 * shortcuts to Today, a focus session and the stopwatch.
 */
export function buildManifest(appName: string, lang: string, copy: ManifestCopy): WebAppManifest {
  return {
    name: appName,
    short_name: appName,
    description: copy.description,
    lang,
    start_url: '/today',
    scope: '/',
    display: 'standalone',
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
      { name: copy.shortcuts.today, url: '/today', icons: shortcutIcon },
      {
        name: copy.shortcuts.focus,
        short_name: copy.shortcuts.focusShort,
        url: '/sessions',
        icons: shortcutIcon,
      },
      { name: copy.shortcuts.stopwatch, url: '/stopwatch', icons: shortcutIcon },
    ],
  };
}
