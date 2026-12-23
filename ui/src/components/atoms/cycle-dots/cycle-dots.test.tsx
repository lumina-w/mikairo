import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CycleDots } from '@/components/atoms/cycle-dots';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const states = (container: HTMLElement) =>
  [...container.querySelectorAll('[data-state]')].map((dot) => dot.getAttribute('data-state'));

describe('CycleDots', () => {
  it('is an image named by its label, with one dot per cycle only seen (WCAG 1.1.1)', () => {
    const { container } = render(<CycleDots completed={1} total={4} label="Cycle 2 of 4" />);
    expect(screen.getByRole('img', { name: 'Cycle 2 of 4' })).toHaveTextContent(/^$/);
    expect(container.querySelectorAll('[data-state]')).toHaveLength(4);
  });

  it('fills the finished cycles, rings the one under way and the ones to come (WCAG 1.4.1)', () => {
    const { container } = render(<CycleDots completed={1} total={4} label="Cycle 2 of 4" />);
    expect(states(container)).toEqual(['done', 'current', 'upcoming', 'upcoming']);
    const [done, current, upcoming] = container.querySelectorAll('[data-state]');
    expect(done?.className).toContain('bg-action');
    expect(current?.className).toContain('border-action');
    expect(current?.className).not.toContain('bg-action');
    expect(upcoming?.className).toContain('border-border-control');
  });

  it('fills every dot once the session is over', () => {
    const { container } = render(<CycleDots completed={4} total={4} label="4 of 4 cycles done" />);
    expect(states(container)).toEqual(['done', 'done', 'done', 'done']);
  });

  it('keeps the counts in range and drops fractions', () => {
    const { container, rerender } = render(
      <CycleDots completed={9} total={3} label="3 of 3 cycles done" />,
    );
    expect(states(container)).toEqual(['done', 'done', 'done']);
    rerender(<CycleDots completed={-2} total={2.7} label="Cycle 1 of 2" />);
    expect(states(container)).toEqual(['current', 'upcoming']);
    rerender(<CycleDots completed={0} total={0} label="Cycle 1 of 1" />);
    expect(states(container)).toEqual(['current']);
  });

  it('draws 8 px round dots and is not focusable', () => {
    const { container } = render(<CycleDots completed={0} total={2} label="Cycle 1 of 2" />);
    for (const dot of container.querySelectorAll('[data-state]'))
      expect(dot.className).toContain('size-(--mk-size-indicator-dot)');
    expect(container.querySelector('[tabindex]')).toBeNull();
  });

  it('requires a label', () => {
    // @ts-expect-error The count in words is required.
    render(<CycleDots completed={1} total={4} />);
  });

  it('keeps the action and border-control rings at 3:1 on the surfaces, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const ring of ['action', 'border-control'] as const)
        for (const surface of ['bg', 'surface'] as const)
          expect(
            contrastRatio(tokens.color[mode][ring], tokens.color[mode][surface]),
            `${ring} on ${surface} in ${mode}`,
          ).toBeGreaterThanOrEqual(3);
  });
});
