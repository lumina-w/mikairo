import { describe, expect, it } from 'vitest';
import {
  type Backlog,
  moveItem,
  moveStage,
  orderOf,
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
