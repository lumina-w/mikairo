// Renders the share cards (public/social-card-<locale>.png, 1200 x 630) from
// src/pages/social-card/[locale].astro. Runs in the page container:
// `pnpm --filter page run social-cards`.
import { spawn, execFileSync } from 'node:child_process';
import { rmSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from '@playwright/test';

const LOCALES = ['es', 'en'];
const PORT = 4399;
const MAX_BYTES = 300 * 1024;
// Inside the project: Astro moves files with rename, which fails across devices.
const outDir = join(process.cwd(), '.astro', 'social-cards');

execFileSync('npx', ['astro', 'build', '--outDir', outDir], {
  env: { ...process.env, SOCIAL_CARDS: '1' },
  stdio: 'inherit',
});

const server = spawn('npx', ['serve', outDir, '-l', String(PORT), '--no-clipboard'], {
  stdio: 'ignore',
});
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  for (const locale of LOCALES) {
    const url = `http://localhost:${PORT}/social-card/${locale}/`;
    for (let attempt = 0; ; attempt += 1) {
      try {
        await page.goto(url, { waitUntil: 'networkidle' });
        break;
      } catch (error) {
        if (attempt >= 40) throw error;
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
    }
    await page.evaluate(() => document.fonts.ready);
    const file = `public/social-card-${locale}.png`;
    await page.locator('[data-social-card]').screenshot({ path: file, animations: 'disabled' });
    const bytes = statSync(file).size;
    if (bytes > MAX_BYTES) throw new Error(`${file} is ${bytes} bytes, over ${MAX_BYTES}`);
    console.log(`${file}: ${Math.round(bytes / 1024)} KB`);
  }
} finally {
  await browser.close();
  server.kill();
  rmSync(outDir, { recursive: true, force: true });
}
