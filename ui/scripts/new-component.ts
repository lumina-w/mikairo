// Scaffolds a component folder with the five files every component has, and a Docs page that
// already holds the twelve H2 sections of the docs standard and the H3 blocks of Variants, Sizes,
// States and Responsive, so a new page starts inside the rules of tests/component-docs.test.ts
// instead of being fixed into them.
//
// Usage: pnpm --filter @mikairo/ui run new:component <atoms|molecules|organisms|templates> <kebab-name>

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export const levels = ['atoms', 'molecules', 'organisms', 'templates'] as const;
export type Level = (typeof levels)[number];

const pascal = (name: string) =>
  name
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join('');

/** The files of a new component, by file name, for `src/components/<level>/<name>/`. */
export function componentFiles(level: Level, name: string): Record<string, string> {
  const Name = pascal(name);
  const title = `${level.charAt(0).toUpperCase()}${level.slice(1)}/${Name}`;
  const path = `@/components/${level}/${name}`;
  const row = (cells: string) => `    <tr>\n${cells}\n    </tr>`;
  const template = level === 'templates';
  // Small components show light and dark side by side; organisms and templates full width, light
  // above dark.
  const preview = (story: string) =>
    `<ThemePreview of={${Name}Stories.${story}}${level === 'organisms' || template ? ' layout="rows"' : ''} />`;
  const tokens = `<ComponentTokens componentColumn rows={[{ part: 'TODO', token: '--mk-color-border' }]} />`;
  const block = (item: string) =>
    `### ${item}\n\nTODO: one line on what it looks like.\n\n**When to use:** TODO.\n\n**When not to use:** TODO.\n\n${preview('Playground')}\n\n${tokens}`;
  const responsive = (item: string, applies: string) =>
    `### ${item}\n\nTODO: how it adapts.\n\n**Applies:** ${applies}.\n\n**Behaviour:** TODO: \`fixed\`, \`fill\` or \`reflow\`.\n\n${
      template && item === 'Desktop'
        ? `<DesktopPreview of={${Name}Stories.Desktop} />`
        : preview('Playground')
    }\n\n${tokens}`;
  const practice = (text: string) =>
    `      <td>\n        ${text}\n        <PracticeExample>\n          <${Name} />\n        </PracticeExample>\n      </td>`;

  return {
    [`${name}.tsx`]: `import { cn } from '@/lib/cn';

export interface ${Name}Props {
  /** Extra classes for layout only, such as a margin; never a colour or a size. */
  className?: string;
}

/** TODO: one sentence on what ${Name} is and where it goes. */
export function ${Name}({ className }: ${Name}Props) {
  return <div className={cn(className)} />;
}
`,
    'index.ts': `export { ${Name} } from '${path}/${name}';
export type { ${Name}Props } from '${path}/${name}';
`,
    [`${name}.stories.tsx`]: `import type { Meta, StoryObj } from '@storybook/react-vite';
import { ${Name} } from '${path}';${template ? "\nimport { desktopFrame } from '@/foundations/desktop-frame';" : ''}

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: '${title}',
  component: ${Name},
  tags: ['beta'],
} satisfies Meta<typeof ${Name}>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
${
  template
    ? `
// A 1280 px wide screen, scaled to the width of the docs column.
export const Desktop: Story = { tags: ['!dev'], decorators: [desktopFrame] };
`
    : ''
}`,
    [`${name}.test.tsx`]: `import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { ${Name} } from '${path}';

describe('${Name}', () => {
  it('renders', () => {
    expect(renderToStaticMarkup(<${Name} />)).toContain('<div');
  });
});
`,
    [`${name}.mdx`]: `import { ${Name} } from '${path}';
import * as ${Name}Stories from './${name}.stories'; // allow-parent-path: Storybook's indexer resolves the CSF file of of={} without aliases
import { ComponentTokens, ${template ? 'DesktopPreview, ' : ''}PracticeExample, PropsTable, ThemePreview } from '@/foundations/blocks';
import { Meta } from '@storybook/addon-docs/blocks';

<Meta of={${Name}Stories} />

# ${Name}

## Overview

**Status:** \`beta\`

TODO: what ${Name} is, and the library components it is built from, each linked.

## When to use

- **TODO:** when to use it.
- **TODO:** Use another component instead.

## Anatomy

1. **TODO:** each part, numbered, with the library component that draws it linked.

<ThemePreview of={${Name}Stories.Playground} layout="light" />

## Variants

${block('Default')}

## Sizes

${block('Medium')}

## States

${block('Default')}

${block('Disabled')}

## Responsive

${responsive('Phone', 'container below 768 px')}

${responsive('Tablet', 'container from 768 to 1023 px')}

${responsive('Desktop', 'container from 1024 px')}

## Shared tokens

<ComponentTokens componentColumn rows={[{ part: 'TODO', token: '--mk-radius-control' }]} />

## Props

<PropsTable of={${Name}Stories} />

## Accessibility

- TODO: each WCAG criterion, linked, and how ${Name} meets it; a test of \`${name}.test.tsx\` cites it in its title, as in (WCAG 2.1.1).

<table>
  <thead>
    <tr>
      <th>Key</th>
      <th>Action</th>
    </tr>
  </thead>
  <tbody>
${row('      <td>TODO</td>\n      <td>TODO</td>')}
  </tbody>
</table>

## Content

- **TODO:** how to write its text.

## Do and don't

<table>
  <thead>
    <tr>
      <th>Do</th>
      <th>Don't</th>
    </tr>
  </thead>
  <tbody>
${[1, 2, 3, 4].map(() => row(`${practice('TODO.')}\n${practice('TODO.')}`)).join('\n')}
  </tbody>
</table>
`,
  };
}

const isLevel = (value: string | undefined): value is Level => levels.includes(value as Level);

function main(args: string[]) {
  const [level, name] = args;
  if (!isLevel(level) || !name || !/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(name)) {
    process.stderr.write(`Usage: new:component <${levels.join('|')}> <kebab-name>\n`);
    process.exit(1);
  }
  const folder = join('src/components', level, name);
  if (existsSync(folder)) {
    process.stderr.write(`${folder} already exists\n`);
    process.exit(1);
  }
  mkdirSync(folder, { recursive: true });
  for (const [file, content] of Object.entries(componentFiles(level, name)))
    writeFileSync(join(folder, file), content);
  process.stdout.write(
    `Created ${folder}. Export it from src/components/${level}/index.ts and replace every TODO.\n`,
  );
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main(process.argv.slice(2));
