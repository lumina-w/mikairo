import { cpSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const distDir = resolve('dist');
mkdirSync(distDir, { recursive: true });

for (const file of ['base.css', 'tokens.css', 'theme.css']) {
  copyFileSync(resolve('src/styles', file), resolve(distDir, file));
}
const fontsCss = readFileSync(resolve('src/styles/fonts.css'), 'utf8').replaceAll(
  '../assets/fonts/',
  './fonts/',
);
writeFileSync(resolve(distDir, 'fonts.css'), fontsCss);
for (const directory of ['fonts', 'icons', 'illustrations']) {
  cpSync(resolve('src/assets', directory), resolve(distDir, directory), { recursive: true });
}
cpSync(resolve('src/brands/generated'), resolve(distDir, 'brand-files'), { recursive: true });
