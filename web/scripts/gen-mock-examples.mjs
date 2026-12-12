// Extracts the response examples of the API contract into a JSON file the
// MSW mocks start from, so mock data always comes from api/openapi.yaml.
// Usage: node scripts/gen-mock-examples.mjs (run by pnpm api:types)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { parse } from 'yaml';

const spec = parse(
  readFileSync(
    resolve(
      import.meta.dirname,
      '../../api/openapi.yaml',
    ) /* allow-parent-path: the contract lives in the api component */,
    'utf8',
  ),
);
const out = {};
for (const [path, item] of Object.entries(spec.paths)) {
  for (const [method, op] of Object.entries(item)) {
    if (!op || typeof op !== 'object' || !op.operationId) continue;
    const responses = {};
    for (const [status, response] of Object.entries(op.responses ?? {})) {
      const content =
        response?.content?.['application/json'] ?? response?.content?.['application/problem+json'];
      const example = content?.example ?? Object.values(content?.examples ?? {})[0]?.value;
      if (example !== undefined) responses[status] = example;
    }
    out[op.operationId] = { method: method.toUpperCase(), path, responses };
  }
}
writeFileSync(resolve('src/mocks/examples.gen.json'), `${JSON.stringify(out, null, 2)}\n`);
console.log(`Wrote ${Object.keys(out).length} operations to src/mocks/examples.gen.json`);
