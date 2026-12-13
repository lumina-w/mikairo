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
const colorNameOverrides = {
  bg: 'background',
  header: 'header-background',
  text: 'text-primary',
  'text-2': 'text-secondary',
  'text-3': 'text-tertiary',
  ember: 'accent-ember',
  'ember-text': 'accent-ember-text',
  'ember-soft': 'accent-ember-subtle',
  'on-ember': 'on-accent-ember',
  gold: 'accent-gold',
  'gold-text': 'accent-gold-text',
  'gold-soft': 'accent-gold-subtle',
  'gold-ring': 'accent-gold-ring',
  achieve: 'achievement',
  'on-achieve': 'on-achievement',
  manual: 'manual-entry',
  'toast-bg': 'toast-background',
  'toast-fg': 'toast-foreground',
  'term-bg': 'terminal-background',
  'term-border': 'terminal-border',
  'term-line': 'terminal-line',
  'term-text': 'terminal-text',
  'term-dim': 'terminal-text-muted',
  'term-accent': 'terminal-accent',
  'heat-0': 'heatmap-0',
  'heat-1': 'heatmap-1',
  'heat-2': 'heatmap-2',
  'heat-3': 'heatmap-3',
  'heat-4': 'heatmap-4',
};
const colorTokenName = (key) => colorNameOverrides[key] ?? kebab(key);

const add = (name, value) => lines.push(`  --mk-${name}: ${value};`);
const legacyAliases = [];
const addColors = (colors) => {
  for (const [key, value] of Object.entries(colors)) {
    const tokenName = colorTokenName(key);
    add(`color-${tokenName}`, value);
    legacyAliases.push([`k-${key}`, `var(--mk-color-${tokenName})`]);
  }
};

addColors(tokens.color.light);
for (const [key, value] of Object.entries(tokens.color.category)) {
  add(`color-category-${kebab(key)}`, value);
  legacyAliases.push([`k-cat-${key}`, `var(--mk-color-category-${kebab(key)})`]);
}
for (const [key, value] of Object.entries(tokens.color.productCategory)) {
  add(`color-category-product-${kebab(key)}`, value);
  legacyAliases.push([`k-cat-${key}`, `var(--mk-color-category-product-${kebab(key)})`]);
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
  const match = value.match(/^(\d+(?:\.\d+)?px)\/(\d+(?:\.\d+)?px)/);
  if (match) {
    add(`font-size-${kebab(key)}`, match[1]);
    add(`line-height-${kebab(key)}`, match[2]);
  }
}
for (const [key, value] of Object.entries(tokens.font.letterSpacing))
  add(`letter-spacing-${kebab(key)}`, value);
add('font-variant-numeric', tokens.font.numeric.tabular);
for (const [key, value] of Object.entries(tokens.space)) add(`space-${key}`, value);
for (const [key, value] of Object.entries(tokens.size)) add(`size-${kebab(key)}`, value);
for (const [key, value] of Object.entries(tokens.radius)) {
  add(`radius-${kebab(key)}`, value);
  legacyAliases.push([`k-radius-${key}`, `var(--mk-radius-${kebab(key)})`]);
}
for (const [key, value] of Object.entries(tokens.shadow.light)) {
  add(`shadow-${kebab(key)}`, value);
  legacyAliases.push([`k-shadow-${key}`, `var(--mk-shadow-${kebab(key)})`]);
}
for (const [key, value] of Object.entries(tokens.motion.duration)) {
  add(`motion-duration-${kebab(key)}`, value);
  if (['micro', 'base', 'sheet'].includes(key))
    legacyAliases.push([`k-dur-${key}`, `var(--mk-motion-duration-${kebab(key)})`]);
}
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
  add(`color-${colorTokenName(key)}`, value);
}
for (const [key, value] of Object.entries(tokens.shadow.dark)) add(`shadow-${kebab(key)}`, value);
lines.push(
  '  }',
  '}',
  '',
  '@media (prefers-reduced-motion: reduce) {',
  '  :root {',
  '    --mk-motion-duration-micro: 0ms;',
  '    --mk-motion-duration-base: 0ms;',
  '    --mk-motion-duration-sheet: 150ms;',
  '  }',
  '}',
);

writeFileSync(resolve(packageRoot, 'src/styles/tokens.css'), `${lines.join('\n')}\n`);
