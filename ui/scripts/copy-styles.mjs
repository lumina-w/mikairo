import { cpSync, copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const distDir = resolve('dist');
mkdirSync(distDir, { recursive: true });

for (const file of ['tokens.css', 'theme.css']) {
  copyFileSync(resolve('src/styles', file), resolve(distDir, file));
}
const fontsCss = readFileSync(resolve('src/styles/fonts.css'), 'utf8').replaceAll(
  '../assets/fonts/',
  './fonts/',
);
writeFileSync(resolve(distDir, 'fonts.css'), fontsCss);
const loaderCss = readFileSync(resolve('src/styles/components.css'), 'utf8').replaceAll(
  '../assets/brand/',
  './brand/',
);
writeFileSync(resolve(distDir, 'loader.css'), loaderCss);

for (const directory of ['brand', 'fonts', 'icons', 'illustrations', 'logo', 'pwa']) {
  cpSync(resolve('src/assets', directory), resolve(distDir, directory), { recursive: true });
}
cpSync(resolve('src/assets/logo'), resolve(distDir, 'assets/logo'), { recursive: true });

// Astro consumers compile these source components in their own Astro build.
cpSync(resolve('src/astro'), resolve(distDir, 'astro'), { recursive: true });
