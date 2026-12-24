import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { render, screen } from '@testing-library/react';
import { Mail, Save } from 'lucide-react';
import { createElement } from 'react';
import { describe, expect, it } from 'vitest';
import { Button } from '../src/components/atoms/button';
import { Icon } from '../src/components/atoms/icon';
import { Text } from '../src/components/atoms/text';
import { contrastRatio } from '../src/foundations/contrast';
import { contrastPairs, minimumContrast } from '../src/foundations/contrast-pairs';
import tokens from '../src/tokens/tokens.json';
import { citationProblems } from './docs-rules';

describe('foundation tokens', () => {
  it('provides a touch target at least 24 CSS pixels wide (WCAG 2.5.8)', () => {
    expect(parseFloat(tokens.size.tap)).toBeGreaterThanOrEqual(24);
  });

  it('removes all token durations under reduced motion (WCAG 2.3.3)', () => {
    const css = readFileSync('src/styles/tokens.css', 'utf8');
    const reduced = css.split('@media (prefers-reduced-motion: reduce)')[1];
    for (const name of Object.keys(tokens.motion.duration)) {
      const kebab = name.replace(/[A-Z]/g, (letter) => '-' + letter.toLowerCase());
      expect(reduced).toContain(`--mk-motion-duration-${kebab}: 0ms;`);
    }
  });

  it('keeps a 150 ms opacity fade for entrances under reduced motion', () => {
    const css = readFileSync('src/styles/tokens.css', 'utf8');
    const [base, reduced] = css.split('@media (prefers-reduced-motion: reduce)');
    expect(tokens.motion.reducedFade).toBe('150ms');
    expect(base).toContain('--mk-motion-reduced-fade: 150ms;');
    expect(reduced).not.toContain('--mk-motion-reduced-fade');
    const theme = readFileSync('src/styles/theme.css', 'utf8');
    const themeReduced = theme.split('@media (prefers-reduced-motion: reduce)')[1];
    expect(themeReduced).toContain('.animate-fade-in');
    expect(themeReduced).toContain('animation: fade-in var(--mk-motion-reduced-fade) linear;');
  });

  it('stops the spinner and loading bar loops under reduced motion (WCAG 2.2.2)', () => {
    const theme = readFileSync('src/styles/theme.css', 'utf8');
    const themeReduced = theme.split('@media (prefers-reduced-motion: reduce)')[1]!;
    expect(themeReduced).toMatch(/\.animate-sync,\s*\.animate-loading-bar\s*\{\s*animation: none;/);
    expect(theme).not.toContain('skeleton-pulse');
  });

  it('keeps timings under reduced motion, since they are not motion', () => {
    const css = readFileSync('src/styles/tokens.css', 'utf8');
    const [base, reduced] = css.split('@media (prefers-reduced-motion: reduce)');
    expect(base).toContain(`--mk-timing-toast-dwell: ${tokens.timing.toastDwell};`);
    expect(reduced).not.toContain('--mk-timing-');
  });

  it('keeps the breakpoints and the named container sizes equal to their tokens', () => {
    const theme = readFileSync('src/styles/theme.css', 'utf8');
    const rem = (name: string) => {
      const match = theme.match(new RegExp(`--${name}: ([\\d.]+)rem;`));
      return match ? `${Number(match[1]) * 16}px` : undefined;
    };
    const mirrored: Record<string, string> = {
      'breakpoint-sm': tokens.breakpoint.sm,
      'breakpoint-md': tokens.breakpoint.md,
      'breakpoint-lg': tokens.breakpoint.lg,
      'breakpoint-xl': tokens.breakpoint.xl,
      'container-compact': tokens.size.dialogSm,
      'container-regular': tokens.layout.containerModal,
      'container-wide': tokens.layout.containerContent,
      'container-tablet': tokens.breakpoint.md,
      'container-desktop': tokens.breakpoint.lg,
      'container-page': tokens.layout.containerPage,
    };
    for (const [name, value] of Object.entries(mirrored)) expect(rem(name), name).toBe(value);
  });

  it('calculates the WCAG contrast range', () => {
    expect(contrastRatio('#FFFFFF', '#000000')).toBeCloseTo(21);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBe(1);
  });

  it('composites a translucent hex foreground over its background', () => {
    expect(contrastRatio('#00000000', '#FFFFFF')).toBe(1);
    expect(contrastRatio('#000000FF', '#FFFFFF')).toBeCloseTo(21);
    expect(() => contrastRatio('rgb(0 0 0)', '#FFFFFF')).toThrow('Unsupported color');
  });

  it('writes every color as hexadecimal', () => {
    const hex = /^#[\dA-F]{6}([\dA-F]{2})?$/;
    const colors = [
      ...Object.values(tokens.color.light),
      ...Object.values(tokens.color.dark),
      ...Object.values(tokens.color.palette),
    ];
    for (const value of colors) expect(value).toMatch(hex);
    for (const value of [
      ...Object.values(tokens.shadow.light),
      ...Object.values(tokens.shadow.dark),
    ])
      expect(value).not.toMatch(/rgb|hsl/);
  });

  it('names color roles by purpose, never by rank or hue', () => {
    const roles = Object.keys(tokens.color.light);
    expect(Object.keys(tokens.color.dark)).toEqual(roles);
    for (const role of roles)
      expect(role).not.toMatch(
        /primary|secondary|tertiary|ember|gold|teal|blue|green|red|orange|gray|grey|black/,
      );
  });
});

describe('color contrast', () => {
  for (const { background, foreground, kind } of contrastPairs.filter(
    (pair) => pair.kind !== 'decorative',
  )) {
    for (const mode of ['light', 'dark'] as const) {
      it(`${foreground} on ${background} meets ${minimumContrast[kind]}:1 in ${mode} (WCAG 1.4.3, 1.4.11)`, () => {
        const ratio = contrastRatio(tokens.color[mode][foreground], tokens.color[mode][background]);
        expect(ratio).toBeGreaterThanOrEqual(minimumContrast[kind]);
      });
    }
  }

  it('maps every color role to a Tailwind utility', () => {
    const theme = readFileSync('src/styles/theme.css', 'utf8');
    for (const role of Object.keys(tokens.color.light))
      expect(theme).toContain(`--color-${role}: var(--mk-color-${role});`);
  });
});

describe('text styles and sizes', () => {
  const theme = readFileSync('src/styles/theme.css', 'utf8');
  const css = readFileSync('src/styles/tokens.css', 'utf8');
  const name = (key: string) =>
    key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`).replace(/(\D)(\d)/, '$1-$2');

  it('composes every text style from published primitives and gives it a utility', () => {
    for (const [key, style] of Object.entries(tokens.font.textStyle)) {
      expect(Object.keys(tokens.font.size)).toContain(style.size);
      expect(Object.keys(tokens.font.weight)).toContain(style.weight);
      expect(Object.keys(tokens.font.family)).toContain(style.family);
      if (style.letterSpacing !== 'normal')
        expect(Object.keys(tokens.font.letterSpacing)).toContain(style.letterSpacing);
      expect(css).toContain(`--mk-text-style-${name(key)}-font-size:`);
      expect(theme).toContain(`@utility text-style-${name(key)} {`);
    }
  });

  it('provides small, medium and large control heights, the medium one a touch target', () => {
    const heights = ['controlSm', 'controlMd', 'controlLg'].map((key) =>
      parseFloat(tokens.size[key as keyof typeof tokens.size]),
    );
    expect(heights).toEqual([...heights].sort((a, b) => a - b));
    expect(heights[1]).toBeGreaterThanOrEqual(parseFloat(tokens.size.tap));
    for (const size of ['sm', 'md', 'lg'])
      expect(theme).toContain(`--spacing-control-${size}: var(--mk-size-control-${size});`);
  });

  it('stacks popovers, toasts and tooltips above a modal (WCAG 2.4.11)', () => {
    const { modal, popover, toast, tooltip } = tokens.zIndex;
    expect(popover).toBeGreaterThan(modal);
    expect(toast).toBeGreaterThan(popover);
    expect(tooltip).toBeGreaterThan(toast);
  });
});

describe('token tiers', () => {
  const sources = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory())
        return ['assets', 'brands', 'foundations', 'styles', 'tokens'].includes(entry.name)
          ? []
          : sources(path);
      return /\.(css|ts|tsx)$/.test(entry.name) ? [path] : [];
    });

  it('keeps components on semantic roles, never on a primitive', () => {
    const primitive = new RegExp(
      Object.keys(tokens.color.palette)
        .map((name) => `--mk-color-${name}\\b|\\b(bg|border|fill|stroke|text)-${name}\\b`)
        .join('|'),
    );
    for (const file of sources('src')) expect(readFileSync(file, 'utf8')).not.toMatch(primitive);
  });
});

describe('brand files', () => {
  it('publishes the installation assets through one package subpath', () => {
    const manifest = JSON.parse(readFileSync('package.json', 'utf8')) as {
      exports: Record<string, unknown>;
    };

    expect(manifest.exports['./brands/*']).toBe('./dist/brand-files/*');
    expect(manifest.exports['./pwa/*']).toBeUndefined();
    expect(existsSync('src/assets/pwa')).toBe(false);
    expect(readdirSync('src/brands/generated').sort()).toEqual([
      'apple-touch-icon.png',
      'favicon.ico',
      'icon-192.png',
      'icon-512.png',
      'icon-maskable-512.png',
      'mark.svg',
      'social-card-en.png',
      'social-card-es.png',
    ]);
  });

  it('publishes one Open Graph share card per product language', () => {
    for (const locale of ['en', 'es']) {
      const card = readFileSync(`src/brands/generated/social-card-${locale}.png`);
      expect(card.subarray(1, 4).toString('ascii')).toBe('PNG');
      expect([card.readUInt32BE(16), card.readUInt32BE(20)]).toEqual([1200, 630]);
      expect(card.length).toBeLessThanOrEqual(300 * 1024);
    }
  });

  it('embeds the three native favicon resolutions in one ICO', () => {
    const ico = readFileSync('src/brands/generated/favicon.ico');
    expect(ico.readUInt16LE(2)).toBe(1);
    expect(ico.readUInt16LE(4)).toBe(3);
    expect([6, 22, 38].map((offset) => [ico[offset], ico[offset + 1]])).toEqual([
      [16, 16],
      [32, 32],
      [48, 48],
    ]);
  });

  it('publishes a scalable mark from the approved vector source', () => {
    const mark = readFileSync('src/brands/generated/mark.svg', 'utf8');
    expect(mark).toContain('viewBox="0 0 24 24"');
    expect(mark).toContain('aria-label="Mi Kairo"');
    expect(mark).not.toContain('<metadata>');
    expect(mark).toContain('stroke-width="2.6"');
    expect(existsSync('src/brands/source/favicon.svg')).toBe(false);
    expect(existsSync('src/brands/source/icon-source.svg')).toBe(false);
  });

  it('uses the approved product name in the vector marks (WCAG 1.1.1)', () => {
    const marks = readdirSync('src/brands/source').filter(
      (name) => name === 'mark.svg' || /^mikairo-logo.*\.svg$/.test(name),
    );
    expect(marks).toHaveLength(4);
    for (const name of marks) {
      const svg = readFileSync(`src/brands/source/${name}`, 'utf8');
      expect(svg).toContain('aria-label="Mi Kairo"');
      expect(svg).not.toContain('>Mikairo</text>');
    }
  });
});

describe('iconography', () => {
  const components = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return components(path);
      return /\.tsx$/.test(entry.name) ? [path] : [];
    });

  it('lists every Lucide icon a component or its stories import in the catalog', () => {
    const blocks = readFileSync('src/foundations/blocks.tsx', 'utf8');
    const catalog = blocks
      .split('export function IconCatalog()')[1]!
      .split('const icons = {')[1]!
      .split('};')[0]!;
    const listed = new Set(catalog.split(',').map((name) => name.trim()));
    const used = new Set(
      components('src/components').flatMap((file) =>
        Array.from(
          readFileSync(file, 'utf8').matchAll(/import \{([^}]*)\} from 'lucide-react'/g),
          ([, names = '']) =>
            names
              .split(',')
              .map((name) =>
                name
                  .trim()
                  .split(/\s+as\s+/)[0]!
                  .replace(/^type\s+/, ''),
              )
              .filter((name) => /^[A-Z]/.test(name) && !name.startsWith('Lucide')),
        ).flat(),
      ),
    );
    expect([...used].filter((name) => !listed.has(name))).toEqual([]);
  });
});

// The criteria the Foundations pages claim, each proven here by the piece that applies it.
describe('foundation criteria', () => {
  // The owner's rule: every criterion a Foundations page claims is cited by a test here or in
  // e2e/foundations.a11y.spec.ts, or says what will check it.
  const tests = ['tests/foundations.test.ts', 'e2e/foundations.a11y.spec.ts']
    .map((path) => readFileSync(join(process.cwd(), path), 'utf8'))
    .join('\n');
  it.each(
    readdirSync(join(process.cwd(), 'src/foundations')).filter((file) => file.endsWith('.mdx')),
  )('%s cites a test for every criterion it claims', (file) => {
    const docs = readFileSync(join(process.cwd(), 'src/foundations', file), 'utf8');
    expect(citationProblems(docs, tests, true)).toEqual([]);
  });

  it('names an icon that carries meaning and hides a decorative one (WCAG 1.1.1)', () => {
    render(
      createElement(
        'div',
        null,
        createElement(Icon, { icon: Mail, label: 'Email' }),
        createElement(Icon, { icon: Save }),
      ),
    );
    expect(screen.getAllByRole('img')).toHaveLength(1);
    expect(screen.getByRole('img', { name: 'Email' })).toBeInTheDocument();
  });

  it('names a button with an icon by its visible text alone (WCAG 2.5.3)', () => {
    render(createElement(Button, { icon: Save }, 'Save changes'));
    expect(screen.getByRole('button', { name: 'Save changes' })).toBeInTheDocument();
  });

  it('takes the heading level from as, never from the text style (WCAG 1.3.1)', () => {
    render(createElement(Text, { as: 'h2', variant: 'body' }, 'Your habits'));
    expect(screen.getByRole('heading', { level: 2, name: 'Your habits' })).toBeInTheDocument();
  });

  it('draws the 2 px action outline on every keyboard focus (WCAG 2.4.7)', () => {
    const base = readFileSync(join(process.cwd(), 'src/styles/base.css'), 'utf8');
    expect(base).toMatch(
      /:focus-visible \{\s*outline: var\(--mk-border-width-focus\) solid var\(--mk-color-action\);/,
    );
    expect(tokens.borderWidth.focus).toBe('2px');
  });
});
