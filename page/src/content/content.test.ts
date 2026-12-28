import { describe, expect, it } from 'vitest';
import * as en from '@/content/en';
import * as es from '@/content/es';

const EM_DASH = String.fromCharCode(0x2014);

/** Shape of a value: object keys and array lengths, never the text. */
function shape(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(shape);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value)
        .filter(([k]) => k !== 'locale')
        .map(([k, v]) => [k, shape(v)]),
    );
  }
  return typeof value;
}

function strings(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (Array.isArray(value)) return value.flatMap(strings);
  if (value && typeof value === 'object') return Object.values(value).flatMap(strings);
  return [];
}

describe('locale content', () => {
  it('has the same shape in Spanish and English', () => {
    expect(shape(en)).toEqual(shape(es));
  });

  it('has no em dash in any string', () => {
    for (const s of [...strings(es), ...strings(en)]) expect(s).not.toContain(EM_DASH);
  });

  it('has no empty strings', () => {
    for (const s of [...strings(es), ...strings(en)]) expect(s.trim()).not.toBe('');
  });

  it('uses unique FAQ ids shared by both locales', () => {
    const ids = es.landing.faq.items.map((q) => q.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(en.landing.faq.items.map((q) => q.id)).toEqual(ids);
  });

  it('discloses how Google data is used, with the limited use statement', () => {
    for (const [page, statement] of [
      [es.privacy, 'uso limitado'],
      [en.privacy, 'Limited Use'],
    ] as const) {
      const google = page.sections.find((s) => s.id === 'google');
      expect(google?.paragraphs.join(' ')).toContain(statement);
      expect(google?.items?.length).toBeGreaterThan(0);
    }
  });

  it('uses unique section ids inside every legal page', () => {
    for (const page of [es.privacy, es.terms, es.dataProtection, en.privacy, en.terms, en.dataProtection]) {
      const ids = page.sections.map((s) => s.id);
      expect(new Set(ids).size).toBe(ids.length);
    }
  });
});
