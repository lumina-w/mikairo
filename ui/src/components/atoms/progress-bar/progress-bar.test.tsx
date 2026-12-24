import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ProgressBar } from '@/components/atoms/progress-bar';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const base = { label: 'Pages read', max: 20, value: 8, valueText: '8 of 20 pages' };
const part = (name: string) =>
  screen.getByRole('progressbar').querySelector<HTMLElement>(`[data-part="${name}"]`);

describe('ProgressBar', () => {
  it('is a named progressbar with its range, value and words (WCAG 1.1.1, 4.1.2)', () => {
    render(<ProgressBar {...base} />);
    const bar = screen.getByRole('progressbar', { name: 'Pages read' });
    expect(bar).toHaveAttribute('aria-valuemin', '0');
    expect(bar).toHaveAttribute('aria-valuemax', '20');
    expect(bar).toHaveAttribute('aria-valuenow', '8');
    expect(bar).toHaveAttribute('aria-valuetext', '8 of 20 pages');
    expect(part('fill')).toHaveStyle({ width: '40%' });
  });

  it('caps the fill and aria-valuenow at the end of the track and at the start (WCAG 4.1.2)', () => {
    const { rerender } = render(<ProgressBar {...base} value={30} />);
    expect(part('fill')).toHaveStyle({ width: '100%' });
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '20');
    rerender(<ProgressBar {...base} value={-2} />);
    expect(part('fill')).toHaveStyle({ width: '0%' });
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
  });

  it('draws no marker by default, and each marker where its value falls, apart by place (WCAG 1.4.1)', () => {
    const { rerender } = render(<ProgressBar {...base} />);
    for (const name of ['minimum', 'goal', 'pace']) expect(part(name)).toBeNull();
    rerender(<ProgressBar {...base} minimum={15} goalMarker pace={10} />);
    expect(part('minimum')).toHaveStyle({ left: '75%' });
    expect(part('minimum')?.className).toContain('bg-fg');
    expect(part('goal')).toHaveStyle({ left: '100%' });
    expect(part('goal')?.className).toContain('bg-fg-subtle');
    expect(part('pace')).toHaveStyle({ left: '50%' });
    expect(part('pace')?.className).toContain('bg-action');
  });

  it('hides the minimum marker when the minimum is the goal', () => {
    render(<ProgressBar {...base} minimum={20} goalMarker />);
    expect(part('minimum')).toBeNull();
    expect(part('goal')).not.toBeNull();
  });

  it('marks the markers with a surface halo, the fill with its tone and the track with its size', () => {
    const { rerender } = render(<ProgressBar {...base} minimum={12} tone="success" />);
    expect(part('minimum')?.className).toContain('shadow-[0_0_0_2px_var(--mk-color-surface)]');
    expect(part('fill')?.className).toContain('bg-success');
    expect(screen.getByRole('progressbar').className).toContain('h-(--mk-size-progress-track)');
    rerender(<ProgressBar {...base} size="sm" tone="achievement" />);
    expect(part('fill')?.className).toContain('bg-achievement');
    expect(screen.getByRole('progressbar').className).toContain('h-(--mk-size-progress-track-sm)');
  });

  it('dims a disabled bar, which keeps its value and words for assistive technology (WCAG 4.1.2)', () => {
    render(<ProgressBar {...base} disabled valueText="8 of 20 pages, goal closed" />);
    const bar = screen.getByRole('progressbar');
    expect(bar).toHaveAttribute('data-disabled', 'true');
    expect(bar).toHaveAttribute('aria-valuetext', '8 of 20 pages, goal closed');
    expect(bar.className).toContain('opacity-(--mk-opacity-disabled)');
  });

  it('moves the fill with the base motion, which reduced motion sets to zero (WCAG 2.3.3)', () => {
    render(<ProgressBar {...base} />);
    expect(part('fill')?.className).toContain('duration-base');
    expect(part('fill')?.className).toContain('ease-standard');
  });

  it('keeps every marker at 3:1 against its surface halo, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const role of ['fg', 'fg-subtle', 'action'] as const)
        expect(
          contrastRatio(tokens.color[mode][role], tokens.color[mode].surface),
          `${role} marker on its surface halo in ${mode}`,
        ).toBeGreaterThanOrEqual(3);
  });
});
