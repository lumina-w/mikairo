import { describe, expect, it } from 'vitest';
import { DEFAULT_FILTERS, matchesBoard } from '@/features/vision/filter-matches';
import { isOpen } from '@/features/vision/objective-status';
import type { Objective } from '@/features/vision/use-vision';

describe('the status of an objective (flow 27)', () => {
  it.each([
    ['planned', true, true],
    ['active', true, true],
    ['achieved', false, true],
    ['dropped', false, false],
  ] as const)('%s is open: %s, and on the board at first: %s', (status, open, onBoard) => {
    expect(isOpen(status)).toBe(open);
    const objective = { status, area: 'leisure', type: 'material', checkpoints: [] };
    expect(matchesBoard(objective as unknown as Objective, DEFAULT_FILTERS, new Set())).toBe(
      onBoard,
    );
  });
});
