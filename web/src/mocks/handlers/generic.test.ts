import { describe, expect, it } from 'vitest';
import examples from '@/mocks/examples.gen.json';
import { moduleOf } from '@/mocks/handlers/generic';

describe('moduleOf', () => {
  it('gives every contract operation the web calls a VITE_MOCKS module', () => {
    const unmapped = Object.values(examples as Record<string, { path: string }>)
      .map((entry) => entry.path)
      .filter((path) => path !== '/health' && moduleOf(path) === null);
    expect(unmapped).toEqual([]);
  });

  it('answers goals, the tree and backlogs from habits and the stopwatch from focus', () => {
    expect(moduleOf('/goals/{id}/close')).toBe('habits');
    expect(moduleOf('/goal-metrics/{id}/readings')).toBe('habits');
    expect(moduleOf('/life-areas/tree')).toBe('habits');
    expect(moduleOf('/backlog-items/{id}')).toBe('habits');
    expect(moduleOf('/stopwatch-runs/current')).toBe('focus');
  });
});
