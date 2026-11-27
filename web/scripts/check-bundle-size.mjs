// Fails when the initial load (entry JS, its modulepreloads and the entry CSS,
// gzip) exceeds the 200 KB budget. Run after `pnpm build`.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUDGET_BYTES = 200 * 1024;
const dist = resolve('dist');
const html = readFileSync(resolve(dist, 'index.html'), 'utf8');
const assets = new Set(
  [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+\.(?:js|css))"/g)].map((match) => match[1]),
);

let total = 0;
for (const asset of assets) {
  const size = gzipSync(readFileSync(resolve(dist, `.${asset}`))).length;
  total += size;
  console.log(`${(size / 1024).toFixed(1).padStart(8)} KB  ${asset}`);
}
console.log(
  `${(total / 1024).toFixed(1).padStart(8)} KB  initial load (gzip), budget ${BUDGET_BYTES / 1024} KB`,
);
if (total > BUDGET_BYTES) {
  console.error('Initial bundle over budget');
  process.exit(1);
}
