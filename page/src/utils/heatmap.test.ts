import { describe, expect, it } from 'vitest';
import { heatLevels } from '@/utils/heatmap';

describe('heatLevels', () => {
  it('returns one level per day, within 0 to 4', () => {
    const levels = heatLevels(210, 17);
    expect(levels).toHaveLength(210);
    expect(levels.every((l) => l >= 0 && l <= 4)).toBe(true);
  });

  it('leaves the last three days empty', () => {
    expect(heatLevels(112, 31).slice(-3)).toEqual([0, 0, 0]);
  });

  it('is deterministic', () => {
    expect(heatLevels(112, 31)).toEqual(heatLevels(112, 31));
    expect(heatLevels(14, 31)).toEqual([0, 4, 4, 3, 3, 2, 2, 1, 0, 0, 4, 0, 0, 0]);
  });
});
