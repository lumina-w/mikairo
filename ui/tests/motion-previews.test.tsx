import { readFileSync } from 'node:fs';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TokenTable, tokens } from '@/foundations/blocks';

// Vitest leaves CSS out, so the stylesheets the blocks read their token names from come from disk.
vi.mock('@/styles/tokens.css?raw', () => ({
  default: readFileSync('src/styles/tokens.css', 'utf8'),
}));
vi.mock('@/styles/theme.css?raw', () => ({
  default: readFileSync('src/styles/theme.css', 'utf8'),
}));

// Foundations/Motion: every Durations, Easings and Timing row shows a live preview that moves for
// its own duration, pauses with the table's button and stays still under reduced motion.
const tables = [
  { group: 'motion-duration', values: tokens.motion.duration, preview: 'duration' },
  { group: 'motion-easing', values: tokens.motion.easing, preview: 'easing' },
  { group: 'timing', values: tokens.timing, preview: 'duration' },
] as const;

const hold = 700;

function mockReducedMotion(reduce: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduce && query.includes('reduce'),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

const dots = () => [...document.querySelectorAll<HTMLElement>('[data-motion-preview]')];

describe('motion previews', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it.each(tables)('$group: every row moves for its own duration', ({ group, values, preview }) => {
    mockReducedMotion(false);
    render(<TokenTable group={group} values={values} preview={preview} />);
    expect(dots()).toHaveLength(Object.keys(values).length);
    act(() => vi.advanceTimersByTime(hold));
    for (const dot of dots()) {
      expect(dot).toHaveAttribute('data-motion-preview', 'moving');
      expect(dot.style.transitionProperty).toBe('left');
    }
    // Each dot keeps moving until its own duration has passed, then holds and starts over.
    const durations = Object.keys(values).map((name) =>
      parseFloat(
        group === 'timing'
          ? tokens.timing[name as keyof typeof tokens.timing]
          : group === 'motion-duration'
            ? tokens.motion.duration[name as keyof typeof tokens.motion.duration]
            : tokens.motion.duration.sheet,
      ),
    );
    act(() => vi.advanceTimersByTime(Math.min(...durations)));
    for (const dot of dots()) expect(dot).toHaveAttribute('data-motion-preview', 'moving');
  });

  it.each(tables)('$group: the table button pauses every preview', ({ group, values, preview }) => {
    mockReducedMotion(false);
    render(<TokenTable group={group} values={values} preview={preview} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pause animations' }));
    act(() => vi.advanceTimersByTime(hold));
    for (const dot of dots()) expect(dot).toHaveAttribute('data-motion-preview', 'start');
  });

  it.each(tables)('$group: no preview moves under reduced motion', ({ group, values, preview }) => {
    mockReducedMotion(true);
    render(<TokenTable group={group} values={values} preview={preview} />);
    act(() => vi.advanceTimersByTime(hold));
    for (const dot of dots()) expect(dot).toHaveAttribute('data-motion-preview', 'start');
  });
});
