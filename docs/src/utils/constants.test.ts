import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  ALL_PAGE_IDS,
  APP_NAME,
  GROUPS,
  LANGS,
  groupOf,
  isLang,
  langFromPath,
  longDate,
  neighbours,
  pageUrl,
  splitEntryId,
  switchLang,
  waLink,
  withApp,
} from '@/utils/constants';

const CONTENT = join(process.cwd(), 'src/content/guide');
const mdxIds = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory()
      ? mdxIds(join(dir, e.name)).map((f) => `${e.name}/${f}`)
      : e.name.endsWith('.mdx')
        ? [e.name.replace(/\.mdx$/, '')]
        : [],
  );

describe('navigation', () => {
  it('lists every page exactly once', () => {
    expect(new Set(ALL_PAGE_IDS).size).toBe(ALL_PAGE_IDS.length);
  });

  it('has only language folders at the top of the content', () => {
    const top = readdirSync(CONTENT, { withFileTypes: true }).map((e) => e.name);
    expect(top.sort()).toEqual([...LANGS].sort());
  });

  for (const lang of LANGS) {
    it(`has an mdx file in ${lang} for every page and a page for every ${lang} mdx file`, () => {
      expect(mdxIds(join(CONTENT, lang)).sort()).toEqual([...ALL_PAGE_IDS].sort());
    });
  }

  it('prefixes every page id with its group id', () => {
    for (const g of GROUPS) for (const p of g.pages) expect(p.startsWith(`${g.id}/`)).toBe(true);
  });

  it('labels every group in every language', () => {
    for (const g of GROUPS) for (const l of LANGS) expect(g.label[l].length).toBeGreaterThan(0);
  });

  it('computes neighbours at the ends and in the middle', () => {
    expect(neighbours(ALL_PAGE_IDS[0]).prev).toBeNull();
    expect(neighbours(ALL_PAGE_IDS[0]).next).toBe(ALL_PAGE_IDS[1]);
    expect(neighbours(ALL_PAGE_IDS[1]).prev).toBe(ALL_PAGE_IDS[0]);
    expect(neighbours(ALL_PAGE_IDS[ALL_PAGE_IDS.length - 1]).next).toBeNull();
    expect(neighbours('no/such-page')).toEqual({ prev: null, next: null });
  });

  it('finds the group of a page and ignores unknown ids', () => {
    expect(groupOf('habits/create')?.id).toBe('habits');
    expect(groupOf('no/such-page')).toBeUndefined();
  });
});

describe('languages and urls', () => {
  it('builds page urls with the language prefix and a trailing slash', () => {
    expect(pageUrl('es')).toBe('/es/');
    expect(pageUrl('en', 'habits/create')).toBe('/en/habits/create/');
  });

  it('switches the language of a path and falls back to the home page', () => {
    expect(switchLang('/es/habits/create/', 'en')).toBe('/en/habits/create/');
    expect(switchLang('/en/', 'es')).toBe('/es/');
    expect(switchLang('/', 'en')).toBe('/en/');
  });

  it('reads the language of a path', () => {
    expect(langFromPath('/en/days/today/')).toBe('en');
    expect(langFromPath('/es/')).toBe('es');
    expect(langFromPath('/')).toBe('es');
    expect(isLang('fr')).toBe(false);
  });

  it('splits content entry ids and rejects entries outside a language folder', () => {
    expect(splitEntryId('en/habits/create')).toEqual({ lang: 'en', pageId: 'habits/create' });
    expect(() => splitEntryId('habits/create')).toThrow();
  });

  it('writes long dates in the language of the page', () => {
    expect(longDate('2026-11-10', 'es')).toBe('10 de noviembre de 2026');
    expect(longDate('2026-11-10', 'en')).toBe('November 10, 2026');
  });
});

describe('product name and contact', () => {
  it('replaces the {app} placeholder with the product name', () => {
    expect(withApp('Qué es {app}')).toBe(`Qué es ${APP_NAME}`);
  });

  it('builds the WhatsApp link with the prefilled message of each language', () => {
    expect(waLink('es')).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
    expect(decodeURIComponent(waLink('en'))).toContain(`I want to know more about ${APP_NAME}`);
  });
});
