import { describe, expect, it } from 'vitest';
import { heatLevel } from '@/shared/ui/organisms/heat-level';

describe('heatLevel', () => {
  it('maps ratios to the five heatmap levels', () => {
    expect([null, undefined, 0, 0.2, 0.39, 0.4, 0.5, 0.7, 0.8, 1, 1.5].map(heatLevel)).toEqual([
      0, 0, 0, 1, 1, 2, 2, 3, 3, 4, 4,
    ]);
  });
});
