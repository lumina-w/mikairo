import { copyFileSync, mkdirSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const component = process.argv[2];
if (!['web', 'page', 'docs'].includes(component)) {
  throw new Error('Expected web, page or docs as the consumer.');
}

const repoRoot = dirname(dirname(dirname(fileURLToPath(import.meta.url))));
const source = join(repoRoot, 'ui', 'src', 'brands', 'generated');
const destination = join(repoRoot, component, 'public', 'brands');
mkdirSync(destination, { recursive: true });

const files = readdirSync(source);
for (const filename of readdirSync(destination)) {
  if (!files.includes(filename))
    rmSync(join(destination, filename), { recursive: true, force: true });
}

for (const filename of files) {
  copyFileSync(join(source, filename), join(destination, filename));
}
