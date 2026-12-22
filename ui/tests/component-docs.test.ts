import { readFileSync, readdirSync } from 'node:fs';
import { composeStories } from '@storybook/react-vite';
import { type ComponentType, createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { desktopProblems, docsPageProblems, storyProblems } from './docs-rules';

const components = ['atoms', 'molecules', 'organisms', 'templates'].flatMap((level) =>
  readdirSync(join('src/components', level), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join('src/components', level, entry.name, entry.name)),
);

// The page layouts and the desktop bar: each shows its desktop layout on the shared DesktopFrame.
const desktopLayouts = [
  'organisms/app-header',
  'templates/app-shell',
  'templates/auth-template',
  'templates/interstitial-template',
  'templates/onboarding-template',
  'templates/settings-template',
  'templates/stepped-form-template',
];

const storyModules = import.meta.glob<Parameters<typeof composeStories>[0]>(
  '../src/components/*/*/*.stories.tsx',
  { eager: true },
);

/** The stories of a component that render on the DesktopFrame, found by rendering each one. */
function desktopStories(base: string): Set<string> {
  const source = readFileSync(`${base}.stories.tsx`, 'utf8');
  if (!source.includes('desktop-frame')) return new Set();
  const module = storyModules[`../${base}.stories.tsx`];
  if (!module) throw new Error(`no stories module for ${base}`);
  return new Set(
    Object.entries(composeStories(module))
      .filter(([, Story]) =>
        renderToStaticMarkup(createElement(Story as ComponentType)).includes('data-desktop-frame'),
      )
      .map(([name]) => name),
  );
}

describe('component docs', () => {
  // Anatomy shows the component as it renders with no props set: its default variant, tone and size.
  it.each(components)('%s shows its default variant in Anatomy', (base) => {
    const docs = readFileSync(`${base}.mdx`, 'utf8');
    const anatomy = /## Anatomy\n([\s\S]*?)\n## /.exec(docs)?.[1] ?? '';
    // A desktop layout is drawn full width, light above dark, so its Playground is a DesktopPreview.
    expect(anatomy.match(/<(ThemePreview|DesktopPreview) of=\{\w+Stories\.(\w+)\}/g)).toHaveLength(
      1,
    );
    expect(anatomy).toMatch(/<(ThemePreview|DesktopPreview) of=\{\w+Stories\.Playground\} \/>/);

    const stories = readFileSync(`${base}.stories.tsx`, 'utf8');
    expect(stories).toContain('export const Playground: Story = {};');
    const meta = /const meta = \{([\s\S]*?)\n\} satisfies/.exec(stories)?.[1] ?? '';
    expect(meta).not.toMatch(/^\s{4}(variant|tone|size|shape|orientation):/m);
  });

  // The owner's rules: the standard H2 sections in order, and Sizes and States always a table whose
  // every preview is a row with Light and Dark cells, so every page reads the same way.
  it.each(components)('%s follows the page structure and the table rule', (base) => {
    expect(docsPageProblems(readFileSync(`${base}.mdx`, 'utf8'))).toEqual([]);
  });

  // The owner's rule for desktop layouts: drawn on a real 1280 px screen (the shared DesktopFrame),
  // shown full width with light above dark, never side by side and never scaled by hand.
  it.each(components)('%s shows its desktop layouts full width', (base) => {
    expect(storyProblems(readFileSync(`${base}.stories.tsx`, 'utf8'))).toEqual([]);
    const desktop = desktopStories(base);
    expect(desktopProblems(readFileSync(`${base}.mdx`, 'utf8'), desktop)).toEqual([]);
    if (desktopLayouts.some((path) => base.includes(`/${path}/`))) {
      const sizes = /## Sizes\n([\s\S]*?)\n## /.exec(readFileSync(`${base}.mdx`, 'utf8'))?.[1];
      expect(sizes, `${base} shows its desktop layout in Sizes`).toContain('layout="desktop"');
    }
  });

  // Design System Documentation Standard, section 6, Completeness: a page names and links every
  // library component its source renders, so a reader knows what it is built from.
  it.each(components)('%s links every library component its source uses', (base) => {
    const folder = base.slice(0, base.lastIndexOf('/'));
    const own = folder.replace('src/components/', '');
    const sources = readdirSync(folder)
      .filter((file) => /\.tsx?$/.test(file) && !/\.(test|stories)\.tsx?$/.test(file))
      .map((file) => readFileSync(join(folder, file), 'utf8'))
      .join('\n');
    const used = new Set(
      [...sources.matchAll(/from '@\/components\/([a-z]+)\/([a-z-]+)/g)]
        .map(([, layer, name]) => `${layer}/${name}`)
        .filter((path) => path !== own),
    );
    const docs = readFileSync(`${base}.mdx`, 'utf8');
    for (const path of used) {
      const [layer, name] = path.split('/');
      expect(docs, `${own} uses ${path}`).toContain(
        `?path=/docs/${layer}-${name?.replaceAll('-', '')}--docs`,
      );
    }
  });
});
