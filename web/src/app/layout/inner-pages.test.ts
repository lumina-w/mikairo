import { describe, expect, it } from 'vitest';

const sources = import.meta.glob<string>('/src/features/**/*-page.tsx', {
  eager: true,
  import: 'default',
  query: '?raw',
});
const inner = Object.entries(sources).filter(([, source]) => source.includes('<PageTemplate'));

/** Every page the navigation does not open says where it is, always in sight (owner, 31-12-2026). */
describe('the inner pages', () => {
  it('finds them', () => {
    expect(inner.length).toBeGreaterThanOrEqual(11);
  });

  it.each(inner)('%s passes its breadcrumb to the title line', (_path, source) => {
    expect(source).toMatch(/\n {6}breadcrumb=\{/);
  });

  it.each(inner)('%s keeps the breadcrumb out of its content', (_path, source) => {
    expect(source.match(/<(?:Breadcrumb|VisionTrail)\b/g)).toHaveLength(1);
  });
});
