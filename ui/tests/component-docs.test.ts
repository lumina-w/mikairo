import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const components = ['atoms', 'molecules', 'organisms', 'templates'].flatMap((level) =>
  readdirSync(join('src/components', level), { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => join('src/components', level, entry.name, entry.name)),
);

describe('component docs', () => {
  // Anatomy shows the component as it renders with no props set: its default variant, tone and size.
  it.each(components)('%s shows its default variant in Anatomy', (base) => {
    const docs = readFileSync(`${base}.mdx`, 'utf8');
    const anatomy = /## Anatomy\n([\s\S]*?)\n## /.exec(docs)?.[1] ?? '';
    expect(anatomy.match(/<ThemePreview of=\{\w+Stories\.(\w+)\}/g)).toHaveLength(1);
    expect(anatomy).toMatch(/<ThemePreview of=\{\w+Stories\.Playground\} \/>/);

    const stories = readFileSync(`${base}.stories.tsx`, 'utf8');
    expect(stories).toContain('export const Playground: Story = {};');
    const meta = /const meta = \{([\s\S]*?)\n\} satisfies/.exec(stories)?.[1] ?? '';
    expect(meta).not.toMatch(/^\s{4}(variant|tone|size|shape|orientation):/m);
  });

  // The owner's rule: Sizes and States are always a table with Light and Dark cells, even with one
  // size or one state, so every page reads the same way.
  it.each(components)('%s shows its sizes and states in tables', (base) => {
    const docs = readFileSync(`${base}.mdx`, 'utf8');
    for (const section of ['Sizes', 'States']) {
      const body = new RegExp(`## ${section}\\n([\\s\\S]*?)\\n## `).exec(docs)?.[1] ?? '';
      expect(body, `${section} of ${base}`).toContain('<table>');
      expect(body, `${section} of ${base}`).toContain('layout="cells"');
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
