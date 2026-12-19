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
});
