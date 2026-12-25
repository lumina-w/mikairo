import { describe, expect, it } from 'vitest';
import { buildManifest, manifestCopyOf } from '@/features/pwa/manifest';
import enCommon from '@/shared/i18n/extra/en/common.json';
import esCommon from '@/shared/i18n/extra/es/common.json';

describe('web app manifest (flow 20, decision 2)', () => {
  it('takes its text from the default language and has no orientation lock', () => {
    const manifest = buildManifest('Product', 'es', manifestCopyOf(esCommon));
    expect(manifest).toMatchObject({
      name: 'Product',
      short_name: 'Product',
      lang: 'es',
      description: esCommon.pwa.manifest.description,
      start_url: '/today',
      display: 'standalone',
    });
    expect(manifest).not.toHaveProperty('orientation');
  });

  it('offers Today, a focus session and the stopwatch', () => {
    const manifest = buildManifest('Product', 'en', manifestCopyOf(enCommon));
    expect(manifest.shortcuts.map(({ name, url }) => [name, url])).toEqual([
      ['Today', '/today'],
      ['Start a focus session', '/sessions'],
      ['Stopwatch', '/stopwatch'],
    ]);
  });

  it('lists a maskable icon besides the regular ones', () => {
    const manifest = buildManifest('Product', 'es', manifestCopyOf(esCommon));
    expect(manifest.icons.map((icon) => `${icon.sizes} ${icon.purpose}`)).toEqual([
      '192x192 any',
      '512x512 any',
      '512x512 maskable',
    ]);
  });

  it('fails the build when a string is missing', () => {
    expect(() => manifestCopyOf({ pwa: { manifest: { description: 'x' } } })).toThrow();
  });
});
