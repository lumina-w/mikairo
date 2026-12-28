import { describe, expect, it } from 'vitest';
import { blocksInOrder } from '@/features/today/today-order';
import type { Today } from '@/features/today/use-today';

const block = (title: string, from: string, to: string, in_progress = false) =>
  ({
    instance: title,
    series: title,
    title,
    start_at: `2026-11-09T${from}:00Z`,
    end_at: `2026-11-09T${to}:00Z`,
    in_progress,
    habits: [],
  }) satisfies Today['calendar_blocks'][number];

describe('blocksInOrder', () => {
  it('puts the block in progress first, then the next ones, then those already over', () => {
    const blocks = [
      block('early', '08:00', '09:00'),
      block('dawn', '06:00', '07:00'),
      block('now', '10:00', '12:00', true),
      block('night', '20:00', '21:00'),
      block('noon', '13:00', '14:00'),
    ];
    const now = Date.parse('2026-11-09T11:00:00Z');
    expect(blocksInOrder(blocks, now).map((item) => item.title)).toEqual([
      'now',
      'noon',
      'night',
      'dawn',
      'early',
    ]);
  });
});
