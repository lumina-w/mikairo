import { describe, expect, it } from 'vitest';
import { mergeLogs } from '@/features/habits/habit-detail/merge-logs';
import type { HabitLog } from '@/features/habits/use-habit-detail';

const log = (id: string, day: number, patch: Partial<HabitLog> = {}): HabitLog => {
  const at = `2026-11-0${day}T12:00:00Z`;
  return {
    id,
    habit: 'water',
    local_date: `2026-11-0${day}`,
    value: 1,
    extra_value: null,
    moment: null,
    source: 'manual',
    note: null,
    client_created_at: at,
    is_deleted: false,
    created_at: at,
    updated_at: at,
    ...patch,
  };
};

describe('mergeLogs', () => {
  it('adds the logs of the device, the latest day first', () => {
    const merged = mergeLogs([log('a', 2)], [log('c', 4), log('b', 3)]);
    expect(merged.map(({ id }) => id)).toEqual(['c', 'b', 'a']);
  });

  it('keeps the latest version of a log and leaves the deleted ones out', () => {
    const later = '2026-11-08T12:00:00Z';
    const merged = mergeLogs(
      [log('edited', 2), log('stale', 3, { updated_at: later, value: 9 }), log('gone', 4)],
      [
        log('edited', 2, { updated_at: later, value: 5 }),
        log('stale', 3),
        log('gone', 4, { updated_at: later, is_deleted: true }),
      ],
    );
    expect(merged.map(({ id, value }) => [id, value])).toEqual([
      ['stale', 9],
      ['edited', 5],
    ]);
  });
});
