import { copyFileSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const distDir = resolve('dist');
mkdirSync(distDir, { recursive: true });
copyFileSync(resolve('src/styles/tokens.css'), resolve(distDir, 'tokens.css'));
copyFileSync(resolve('src/styles/theme.css'), resolve(distDir, 'theme.css'));
