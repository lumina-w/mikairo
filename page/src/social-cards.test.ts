import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Regenerate with `pnpm --filter page run social-cards`.
describe.each(['es', 'en'])('social-card-%s.png', (locale) => {
  const png = readFileSync(new URL(`../public/social-card-${locale}.png`, import.meta.url));

  it('is a 1200 x 630 PNG', () => {
    expect(png.subarray(1, 4).toString('ascii')).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(1200);
    expect(png.readUInt32BE(20)).toBe(630);
  });

  it('stays under 300 KB', () => {
    expect(png.length).toBeLessThanOrEqual(300 * 1024);
  });
});
