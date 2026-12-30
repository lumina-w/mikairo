import { describe, expect, it } from 'vitest';
import { languages, namespaces } from '@/shared/i18n/i18n';
import { deepMerge } from '@/shared/lib/deep-merge';

type Module = { default: Record<string, unknown> };
const base = import.meta.glob<Module>('./locales/*/*.json', { eager: true });
const extra = import.meta.glob<Module>('./extra/*/*.json', { eager: true });

function leaves(value: unknown, path = ''): [string, unknown][] {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) return [[path, value]];
  return Object.entries(value).flatMap(([key, child]) =>
    leaves(child, path ? `${path}.${key}` : key),
  );
}

function stringsOf(language: string, namespace: string) {
  const file = `${language}/${namespace}.json`;
  return leaves(
    deepMerge(base[`./locales/${file}`]?.default ?? {}, extra[`./extra/${file}`]?.default ?? {}),
  );
}

/** Money has no short unit: the amount already carries its symbol. */
const emptyOnPurpose = ['firstHabit.units.money.short'];

const placeholders = (value: unknown) =>
  [...new Set(JSON.stringify(value).match(/\{\{\s*[\w.]+/g) ?? [])].sort();

describe.each([...namespaces])('strings of %s', (namespace) => {
  const [es, en] = languages.map((language) => new Map(stringsOf(language, namespace)));

  it('exist in both languages, never empty', () => {
    expect([...es!.keys()].sort()).toEqual([...en!.keys()].sort());
    expect(
      [...es!, ...en!].filter(([key, value]) => value === '' && !emptyOnPurpose.includes(key)),
    ).toEqual([]);
    expect(es!.size).toBeGreaterThan(0);
  });

  it('take the same values', () => {
    const different = [...es!].filter(
      ([key, value]) => String(placeholders(value)) !== String(placeholders(en!.get(key))),
    );
    expect(different.map(([key]) => key)).toEqual([]);
  });
});
