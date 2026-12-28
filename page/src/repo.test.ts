import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const EM_DASH = String.fromCharCode(0x2014);

const ROOT = join(import.meta.dirname, '..');
const TEXT = /\.(astro|ts|mjs|css|js|json|md|txt|webmanifest|yml|yaml)$/;
const SKIP = new Set(['node_modules', 'dist', '.astro', '.git', 'test-results', 'playwright-report', 'coverage']);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    if (SKIP.has(name)) return [];
    const path = join(dir, name);
    const stat = statSync(path, { throwIfNoEntry: false });
    if (!stat) return [];
    if (stat.isDirectory()) return files(path);
    return stat.isFile() && TEXT.test(name) ? [path] : [];
  });
}

describe('repository rules', () => {
  it('has no em dash in source, public files or docs', () => {
    const rootFiles = readdirSync(ROOT)
      .filter((name) => TEXT.test(name) && statSync(join(ROOT, name)).isFile())
      .map((name) => join(ROOT, name));
    const offenders = ['src', 'public', 'docs', 'e2e']
      .flatMap((d) => files(join(ROOT, d)))
      .concat(rootFiles)
      .filter((f) => readFileSync(f, 'utf8').includes(EM_DASH));
    expect(offenders).toEqual([]);
  });

  it('never hardcodes the product name in components', () => {
    const offenders = files(join(ROOT, 'src/components')).filter((f) =>
      />\s*Mi ?Kairo\s*</.test(readFileSync(f, 'utf8')),
    );
    expect(offenders).toEqual([]);
  });

  it('links only to the mikairo.co domain, never to kairo.co', () => {
    const offenders = ['src', 'public']
      .flatMap((d) => files(join(ROOT, d)))
      .concat(join(ROOT, 'astro.config.mjs'))
      .filter((f) => /https:\/\/([a-z]+\.)?kairo\.co/.test(readFileSync(f, 'utf8')));
    expect(offenders).toEqual([]);
  });

  it('keeps a strict CSP that still allows Google Analytics', () => {
    const vercel = JSON.parse(readFileSync(join(ROOT, 'vercel.json'), 'utf8')) as {
      headers: { headers: { key: string; value: string }[] }[];
    };
    const csp = vercel.headers.flatMap((h) => h.headers).find((h) => h.key === 'Content-Security-Policy')?.value ?? '';
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');
    expect(csp).toContain("script-src 'self' https://www.googletagmanager.com");
    expect(csp).toContain("frame-ancestors 'none'");
    const layout = readFileSync(join(ROOT, 'src/layouts/BaseLayout.astro'), 'utf8');
    expect(layout).toContain('http-equiv="Content-Security-Policy"');
    expect(layout).toContain('configuredOrigin(import.meta.env.PUBLIC_LEAD_API_URL)');
    expect(layout).toContain('configuredOrigin(import.meta.env.PUBLIC_TURNSTILE_SCRIPT_URL)');
  });
});
