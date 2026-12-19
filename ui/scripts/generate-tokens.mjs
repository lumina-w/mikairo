import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const packageRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tokens = JSON.parse(readFileSync(resolve(packageRoot, 'src/tokens/tokens.json'), 'utf8'));
const kebab = (value) =>
  value.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`).replaceAll('_', '-');
const lines = [
  '/* Generated from src/tokens/tokens.json. Edit the source JSON, then run pnpm run tokens:build. */',
  ':root,',
  '[data-theme="light"] {',
  '  color-scheme: light;',
];
// Legacy `--k-*` names of the PWA, kept as aliases until the PWA consumes this package.
const legacyColorNames = {
  achievement: 'achieve',
  action: 'primary',
  'action-hover': 'primary-hover',
  'action-subtle': 'primary-soft',
  'action-text': 'primary-text',
  'danger-subtle': 'danger-soft',
  'device-frame': 'bezel',
  fg: 'text',
  'fg-muted': 'text-2',
  'fg-subtle': 'text-3',
  'header-bg': 'header',
  'heatmap-0': 'heat-0',
  'heatmap-1': 'heat-1',
  'heatmap-2': 'heat-2',
  'heatmap-3': 'heat-3',
  'heatmap-4': 'heat-4',
  'info-subtle': 'info-soft',
  'manual-entry': 'manual',
  'on-achievement': 'on-achieve',
  'on-action': 'on-primary',
  'on-streak': 'on-ember',
  reward: 'gold',
  'reward-border': 'gold-ring',
  'reward-subtle': 'gold-soft',
  'reward-text': 'gold-text',
  streak: 'ember',
  'streak-subtle': 'ember-soft',
  'streak-text': 'ember-text',
  'success-subtle': 'success-soft',
  'surface-elevated': 'elevated',
  'surface-sunken': 'sunken',
  'terminal-accent': 'term-accent',
  'terminal-bg': 'term-bg',
  'terminal-border': 'term-border',
  'terminal-fg': 'term-text',
  'terminal-fg-muted': 'term-dim',
  'terminal-line': 'term-line',
  'warning-subtle': 'warning-soft',
};

const rolesAddedAfterMigration = new Set(['border-control', 'on-danger', 'selection']);

const add = (name, value) => lines.push(`  --mk-${name}: ${value};`);
const legacyAliases = [];
const addColors = (colors) => {
  for (const [key, value] of Object.entries(colors)) {
    add(`color-${key}`, value);
    if (!rolesAddedAfterMigration.has(key))
      legacyAliases.push([`k-${legacyColorNames[key] ?? key}`, `var(--mk-color-${key})`]);
  }
};

addColors(tokens.color.light);
for (const [key, value] of Object.entries(tokens.color.category)) {
  add(`color-category-${kebab(key)}`, value);
  legacyAliases.push([`k-cat-${key}`, `var(--mk-color-category-${kebab(key)})`]);
}
for (const [key, value] of Object.entries(tokens.color.palette)) add(`color-${kebab(key)}`, value);

for (const [key, value] of Object.entries(tokens.font.family)) {
  add(`font-family-${kebab(key)}`, value);
  legacyAliases.push([`k-font-${key}`, `var(--mk-font-family-${kebab(key)})`]);
}
for (const [key, value] of Object.entries(tokens.font.weight))
  add(`font-weight-${kebab(key)}`, value);
for (const [key, value] of Object.entries(tokens.font.size)) {
  const name = kebab(key);
  add(`font-size-${name}`, value.size);
  add(`line-height-${name}`, value.lineHeight);
}
for (const [key, value] of Object.entries(tokens.font.numeric)) {
  if (typeof value === 'string') continue;
  add(`font-size-${kebab(key)}`, value.size);
  add(`line-height-${kebab(key)}`, value.lineHeight);
}
for (const [key, value] of Object.entries(tokens.font.letterSpacing))
  add(`letter-spacing-${kebab(key)}`, value);
for (const [key, style] of Object.entries(tokens.font.textStyle)) {
  const name = `text-style-${kebab(key).replace(/(\D)(\d)/, '$1-$2')}`;
  add(`${name}-font-family`, `var(--mk-font-family-${style.family})`);
  add(`${name}-font-size`, `var(--mk-font-size-${style.size})`);
  add(`${name}-line-height`, `var(--mk-line-height-${style.size})`);
  add(`${name}-font-weight`, `var(--mk-font-weight-${style.weight})`);
  add(
    `${name}-letter-spacing`,
    style.letterSpacing === 'normal' ? 'normal' : `var(--mk-letter-spacing-${style.letterSpacing})`,
  );
  add(`${name}-text-transform`, style.textTransform);
}
add('font-variant-numeric', tokens.font.numeric.tabular);
for (const [key, value] of Object.entries(tokens.space)) add(`space-${key}`, value);
for (const group of ['gap', 'inset', 'offset']) {
  for (const [key, value] of Object.entries(tokens[group])) add(`${group}-${kebab(key)}`, value);
}
for (const [key, value] of Object.entries(tokens.size)) add(`size-${kebab(key)}`, value);
for (const [key, value] of Object.entries(tokens.borderWidth))
  add(`border-width-${kebab(key)}`, value);
for (const [key, value] of Object.entries(tokens.radius)) {
  add(`radius-${kebab(key)}`, value);
  legacyAliases.push([`k-radius-${key}`, `var(--mk-radius-${kebab(key)})`]);
}
for (const [key, value] of Object.entries(tokens.opacity)) add(`opacity-${kebab(key)}`, value);
for (const [key, value] of Object.entries(tokens.shadow.light)) {
  add(`shadow-${kebab(key)}`, value);
  legacyAliases.push([`k-shadow-${key}`, `var(--mk-shadow-${kebab(key)})`]);
}
for (const [key, value] of Object.entries(tokens.motion.duration)) {
  add(`motion-duration-${kebab(key)}`, value);
  if (['micro', 'base', 'sheet'].includes(key))
    legacyAliases.push([`k-dur-${key}`, `var(--mk-motion-duration-${kebab(key)})`]);
}
// The opacity fade that replaces an entrance under reduced motion: a fade is not movement, so the
// reduced-motion block below keeps it while every duration becomes 0ms.
add('motion-reduced-fade', tokens.motion.reducedFade);
for (const [key, value] of Object.entries(tokens.motion.easing)) {
  add(`motion-easing-${kebab(key)}`, value);
  if (key === 'standard') legacyAliases.push(['k-ease', `var(--mk-motion-easing-${kebab(key)})`]);
}
for (const [key, value] of Object.entries(tokens.breakpoint)) add(`breakpoint-${key}`, value);
for (const [key, value] of Object.entries(tokens.layout)) {
  if (key.startsWith('container')) {
    add(`container-${kebab(key.slice('container'.length)).replace(/^-/, '')}`, value);
  } else {
    add(`layout-${kebab(key)}`, value);
  }
}
// How long content stays before it leaves on its own: not motion, so reduced motion keeps it.
for (const [key, value] of Object.entries(tokens.timing)) add(`timing-${kebab(key)}`, value);
for (const [key, value] of Object.entries(tokens.zIndex)) add(`z-index-${kebab(key)}`, value);
for (const [name, value] of legacyAliases) lines.push(`  --${name}: ${value};`);
lines.push('}', '', '[data-theme="dark"] {', '  color-scheme: dark;');
addColors(tokens.color.dark);
for (const [key, value] of Object.entries(tokens.shadow.dark)) add(`shadow-${kebab(key)}`, value);
lines.push(
  '}',
  '',
  '@media (prefers-color-scheme: dark) {',
  '  :root:not([data-theme="light"]) {',
  '    color-scheme: dark;',
);
for (const [key, value] of Object.entries(tokens.color.dark)) {
  add(`color-${key}`, value);
}
for (const [key, value] of Object.entries(tokens.shadow.dark)) add(`shadow-${kebab(key)}`, value);
lines.push(
  '  }',
  '}',
  '',
  '@media (prefers-reduced-motion: reduce) {',
  '  :root {',
  ...Object.keys(tokens.motion.duration).map(
    (key) => `    --mk-motion-duration-${kebab(key)}: 0ms;`,
  ),
  '  }',
  '}',
);

const target = resolve(packageRoot, 'src/styles/tokens.css');
const output = `${lines.join('\n')}\n`;
if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== output) {
    console.error(
      'src/styles/tokens.css is stale: run pnpm --filter @mikairo/ui run tokens:build.',
    );
    process.exit(1);
  }
} else {
  writeFileSync(target, output);
}
