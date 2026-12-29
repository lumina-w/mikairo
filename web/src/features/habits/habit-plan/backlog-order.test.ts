import { describe, expect, it } from 'vitest';
import {
  type Backlog,
  moveItem,
  moveStage,
  orderOf,
  pendingIn,
  placeItem,
  placeStage,
  withOrder,
} from '@/features/habits/habit-plan/backlog-order';

const at = '2026-12-01T12:00:00Z';
const item = (id: string, stage: string | null, position: number, done = false) => ({
  id,
  habit: 'h',
  stage,
  title: id,
  position,
  done_at: done ? at : null,
  created_at: at,
  updated_at: at,
});
const stage = (id: string, position: number) => ({
  id,
  habit: 'h',
  title: id,
  position,
  created_at: at,
  updated_at: at,
});
const backlog: Backlog = {
  habit: 'h',
  stages: [stage('s2', 1), stage('s1', 0)],
  items: [item('a', null, 0), item('b', null, 1, true), item('c', null, 2), item('d', 's1', 0)],
};

describe('backlog order (flow 15, decision 6)', () => {
  it('sends every stage and item, loose items first', () => {
    expect(orderOf(backlog)).toEqual({
      stages: ['s1', 's2'],
      items: [
        { id: 'a', stage: null },
        { id: 'b', stage: null },
        { id: 'c', stage: null },
        { id: 'd', stage: 's1' },
      ],
    });
  });

  it('moves a pending item past the next pending one of its stage, leaving done items', () => {
    expect(moveItem(backlog, 'c', 'up')?.items.map((entry) => entry.id)).toEqual([
      'c',
      'b',
      'a',
      'd',
    ]);
    expect(moveItem(backlog, 'a', 'up')).toBeNull();
    expect(moveItem(backlog, 'd', 'down')).toBeNull();
  });

  it('moves a stage past its neighbour', () => {
    expect(moveStage(backlog, 's2', 'up')?.stages).toEqual(['s2', 's1']);
    expect(moveStage(backlog, 's2', 'down')).toBeNull();
  });
});

describe('placing by dragging (flow 15, flow 22 step 4)', () => {
  const ids = (order: { items: { id: string; stage: string | null }[] }) =>
    order.items.map((entry) => `${entry.stage ?? 'loose'}:${entry.id}`);

  it('puts an item in a place among the pending ones of its list', () => {
    expect(ids(placeItem(backlog, 'c', null, 0))).toEqual([
      'loose:c',
      'loose:a',
      'loose:b',
      's1:d',
    ]);
    expect(ids(placeItem(backlog, 'a', null, 1))).toEqual([
      'loose:b',
      'loose:c',
      'loose:a',
      's1:d',
    ]);
  });

  it('takes an item to another stage, also an empty one, and back', () => {
    expect(ids(placeItem(backlog, 'a', 's1', 0))).toEqual(['loose:b', 'loose:c', 's1:a', 's1:d']);
    const moved = placeItem(backlog, 'a', 's2', Number.POSITIVE_INFINITY);
    expect(moved.items.find((entry) => entry.id === 'a')?.stage).toBe('s2');
    expect(moved.items).toHaveLength(4);
    const back = placeItem(withOrder(backlog, moved), 'a', null, 0);
    expect(back.items.find((entry) => entry.id === 'a')?.stage).toBeNull();
  });

  it('counts only the pending items, which are the rows on screen', () => {
    expect(pendingIn(backlog, orderOf(backlog), null).map((entry) => entry.id)).toEqual(['a', 'c']);
  });

  it('puts a stage in a place and shows the list in that order', () => {
    const order = placeStage(backlog, 's2', 0);
    expect(order.stages).toEqual(['s2', 's1']);
    expect(orderOf(withOrder(backlog, order))).toEqual(order);
  });
});
