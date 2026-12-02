// Copies the approved API contract from a local mikairo-docs checkout into
// contract/openapi.yaml and records the source commit. The contract is owned
// by mikairo-docs; this repository never edits its copy by hand.
// Usage: KAIRO_DOCS_DIR=../mikairo-docs pnpm api:sync && pnpm api:types
import { execFileSync } from 'node:child_process';
import { copyFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const docsDir = resolve(process.env.KAIRO_DOCS_DIR ?? '../mikairo-docs');
const source = resolve(docsDir, 'docs/api/openapi.yaml');
const commit = execFileSync('git', ['-C', docsDir, 'rev-parse', 'HEAD'], {
  encoding: 'utf8',
}).trim();

copyFileSync(source, resolve('contract/openapi.yaml'));
writeFileSync(
  resolve('contract/SOURCE.json'),
  `${JSON.stringify({ repository: 'lumina-w/mikairo-docs', path: 'docs/api/openapi.yaml', commit }, null, 2)}\n`,
);
console.log(`Contract synced from ${docsDir} at ${commit}`);
