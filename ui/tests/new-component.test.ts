import { describe, expect, it } from 'vitest';
import { componentFiles, levels } from '../scripts/new-component';
import { desktopProblems, section, standardPageProblems, wcagCitationProblems } from './docs-rules';

// The scaffold writes a page that already follows the docs standard, at every level.
describe('new:component', () => {
  it.each(levels)('scaffolds a %s that follows the docs rules', (level) => {
    const files = componentFiles(level, 'sample-thing');
    expect(Object.keys(files).sort()).toEqual([
      'index.ts',
      'sample-thing.mdx',
      'sample-thing.stories.tsx',
      'sample-thing.test.tsx',
      'sample-thing.tsx',
    ]);
    const docs = files['sample-thing.mdx'] ?? '';
    expect(standardPageProblems(docs)).toEqual([]);
    expect(wcagCitationProblems(docs, files['sample-thing.test.tsx'] ?? '')).toEqual([]);
    const desktop = new Set(level === 'templates' ? ['Desktop'] : []);
    expect(desktopProblems(docs, desktop)).toEqual([]);
    if (level === 'templates') {
      expect(section(docs, 'Responsive')).toContain(
        '<DesktopPreview of={SampleThingStories.Desktop} />',
      );
      expect(files['sample-thing.stories.tsx']).toContain('decorators: [desktopFrame]');
    }
    expect(section(docs, 'Anatomy')).toContain(
      '<ThemePreview of={SampleThingStories.Playground} layout="light" />',
    );
    expect(files['sample-thing.stories.tsx']).toContain('export const Playground: Story = {};');
    expect(section(docs, "Do and don't").match(/<PracticeExample>/g)).toHaveLength(8);
  });
});
