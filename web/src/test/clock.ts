import { afterEach, beforeEach, vi } from 'vitest';

/**
 * Puts every test of the file on this day, at noon in Bogotá. Only the date is fixed: timers and
 * animations run as usual. Today takes logs only on its own day (R1), and the example is of a fixed one.
 */
export function onDay(date: string): void {
  beforeEach(() => {
    vi.useFakeTimers({ now: new Date(`${date}T12:00:00-05:00`), toFake: ['Date'] });
  });
  afterEach(() => {
    vi.useRealTimers();
  });
}
