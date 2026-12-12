// Copies the es and en strings of the design handoff into the app and replaces
// the literal product name with the {{appName}} interpolation, so the name
// lives only in VITE_APP_NAME. Usage: pnpm --filter web run i18n:sync
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const docsDir = resolve(process.env.KAIRO_DOCS_DIR ?? '../docs'); // allow-parent-path: the design handoff lives in the docs component
const source = resolve(docsDir, 'docs/design/i18n');
const target = resolve('src/shared/i18n/locales');

for (const lng of ['es', 'en']) {
  mkdirSync(resolve(target, lng), { recursive: true });
  for (const file of readdirSync(resolve(source, lng)).filter((f) => f.endsWith('.json'))) {
    const text = readFileSync(resolve(source, lng, file), 'utf8').replaceAll(
      'Mikairo',
      '{{appName}}',
    );
    JSON.parse(text);
    writeFileSync(resolve(target, lng, file), text.endsWith('\n') ? text : `${text}\n`);
  }
}
console.log(`Locales synced from ${source}`);
