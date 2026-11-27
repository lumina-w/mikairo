import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { ALL_PAGE_IDS, LANGS } from '@utils/constants';

// Repository rules checked on every file of the site: no em dash anywhere, the product
// name only through APP_NAME, colors only from the design tokens, and internal links of
// the guide that resolve to a page of the same language.
const ROOT = process.cwd();
const walk = (dir: string): string[] =>
  readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
const TEXT = /\.(astro|ts|mjs|css|mdx|json|txt|webmanifest|yaml|yml)$/;
const siteFiles = [
  ...walk(join(ROOT, 'src')),
  ...walk(join(ROOT, 'e2e')),
  ...walk(join(ROOT, 'public')),
  ...[
    'astro.config.mjs',
    'eslint.config.mjs',
    'playwright.config.ts',
    'prettier.config.mjs',
    'vitest.config.ts',
    'vercel.json',
    'package.json',
    '.env.example',
  ].map((f) => join(ROOT, f)),
].filter((f) => TEXT.test(f) || f.endsWith('.env.example'));
const EM_DASH = String.fromCharCode(0x2014);
const read = (f: string) => readFileSync(f, 'utf8');
const rel = (f: string) => relative(ROOT, f);

const CONTENT = join(ROOT, 'src/content/guide');
const mdx = walk(CONTENT).filter((f) => f.endsWith('.mdx'));

describe('repository rules', () => {
  it('has no em dash in any site file', () => {
    const offenders = siteFiles.filter((f) => read(f).includes(EM_DASH)).map(rel);
    expect(offenders).toEqual([]);
  });

  it('writes the product name only through APP_NAME', () => {
    // The default of the constant and the header comment of the copied tokens are the
    // only places allowed to name the product; this test file builds the word itself.
    const name = ['Ka', 'iro'].join('');
    const allowed = new Set(['src/utils/constants.ts', 'src/styles/tokens.css', '.env.example']);
    const offenders = siteFiles
      .filter((f) => !allowed.has(rel(f)) && !f.endsWith('.svg'))
      .filter((f) => read(f).includes(name))
      .map(rel);
    expect(offenders).toEqual([]);
  });

  it('uses no color literal outside the design tokens', () => {
    const styleOf = (f: string) =>
      f.endsWith('.css')
        ? read(f)
        : Array.from(read(f).matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g))
            .map((m) => m[1])
            .join('\n');
    const offenders = siteFiles
      .filter((f) => /\.(astro|css)$/.test(f) && !f.endsWith('tokens.css'))
      .filter((f) => /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(styleOf(f)))
      .map(rel);
    expect(offenders).toEqual([]);
  });
});

describe('guide content', () => {
  it('has as many pages in every language', () => {
    for (const lang of LANGS) {
      expect(mdx.filter((f) => rel(f).startsWith(`src/content/guide/${lang}/`))).toHaveLength(
        ALL_PAGE_IDS.length,
      );
    }
  });

  it('quotes title and summary and gives every page an icon', () => {
    for (const f of mdx) {
      const head = read(f).split('---')[1] ?? '';
      expect(head, rel(f)).toMatch(/^title: (['"]).+\1$/m);
      expect(head, rel(f)).toMatch(/^summary: (['"]).+\1$/m);
      expect(head, rel(f)).toMatch(/^icon: [a-z0-9-]+$/m);
    }
  });

  it('links only to existing pages of the same language', () => {
    const valid = new Set(
      LANGS.flatMap((l) => [`/${l}/`, ...ALL_PAGE_IDS.map((p) => `/${l}/${p}/`)]),
    );
    const broken: string[] = [];
    for (const f of mdx) {
      const lang = rel(f).split('/')[3];
      for (const m of read(f).matchAll(/\]\((\/[^)\s#]*)(#[^)\s]*)?\)|href="(\/[^"#]*)/g)) {
        const url = m[1] ?? m[3];
        if (!valid.has(url) || !url.startsWith(`/${lang}/`)) broken.push(`${rel(f)} -> ${url}`);
      }
    }
    expect(broken).toEqual([]);
  });

  it('describes every screenshot marker with a caption and the screen it will show', () => {
    for (const f of mdx) {
      for (const m of read(f).matchAll(/<Shot\b([^>]*)\/>/g)) {
        expect(m[1], rel(f)).toMatch(/title="[^"]+"/);
        expect(m[1], rel(f)).toMatch(/screen="[^"]+"/);
      }
    }
  });
});
