import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  ProgressRing,
  type ProgressRingSize,
  type ProgressRingTone,
} from '@/components/atoms/progress-ring';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const part = (container: HTMLElement, name: string) =>
  container.querySelector<SVGElement>(`[data-part="${name}"]`);

describe('ProgressRing', () => {
  it('is a named progressbar with its percentage and words (WCAG 1.1.1, 1.4.1, 4.1.2)', () => {
    render(<ProgressRing label="Focus session" value={0.43} valueText="31 minutes left" />);
    const ring = screen.getByRole('progressbar', { name: 'Focus session' });
    expect(ring.tagName.toLowerCase()).toBe('svg');
    expect(ring).toHaveAttribute('aria-valuemin', '0');
    expect(ring).toHaveAttribute('aria-valuemax', '100');
    expect(ring).toHaveAttribute('aria-valuenow', '43');
    expect(ring).toHaveAttribute('aria-valuetext', '31 minutes left');
  });

  it('reads the percentage when no words are passed', () => {
    render(<ProgressRing label="Week" value={0.5} />);
    expect(screen.getByRole('progressbar')).not.toHaveAttribute('aria-valuetext');
  });

  it('hides a decorative ring but keeps its centre readable (WCAG 1.1.1)', () => {
    const { container } = render(
      <ProgressRing decorative value={0.81}>
        81 %
      </ProgressRing>,
    );
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(container.querySelector('svg')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('81 %')).toBeVisible();
    expect(part(container, 'centre')).toHaveTextContent('81 %');
  });

  it('draws the arc from 12 o clock as the share of its circumference', () => {
    const { container } = render(<ProgressRing label="Focus" value={0.25} size="lg" />);
    const arc = part(container, 'arc')!;
    const circumference = 2 * Math.PI * 124;
    expect(Number(arc.getAttribute('stroke-dasharray'))).toBeCloseTo(circumference);
    expect(Number(arc.getAttribute('stroke-dashoffset'))).toBeCloseTo(circumference * 0.75);
    expect(arc).toHaveAttribute('transform', 'rotate(-90 140 140)');
    expect(arc).toHaveAttribute('stroke-linecap', 'round');
  });

  it('clamps the value and draws no arc at zero', () => {
    const { container, rerender } = render(<ProgressRing label="Focus" value={-1} />);
    expect(part(container, 'arc')).toBeNull();
    expect(part(container, 'track')).not.toBeNull();
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '0');
    rerender(<ProgressRing label="Focus" value={3} />);
    expect(Number(part(container, 'arc')!.getAttribute('stroke-dashoffset'))).toBeCloseTo(0);
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '100');
    rerender(<ProgressRing label="Focus" value={Number.NaN} />);
    expect(part(container, 'arc')).toBeNull();
  });

  it.each<[ProgressRingTone, string]>([
    ['action', 'stroke-action'],
    ['streak', 'stroke-streak'],
    ['subtle', 'stroke-fg-subtle'],
    ['success', 'stroke-success'],
  ])('paints the %s tone on the arc over the track', (tone, stroke) => {
    const { container } = render(<ProgressRing label="Focus" value={0.5} tone={tone} />);
    expect(part(container, 'arc')!.getAttribute('class')).toContain(stroke);
    expect(part(container, 'track')!.getAttribute('class')).toContain('stroke-track');
  });

  it('uses the action tone and the md size by default', () => {
    const { container } = render(<ProgressRing label="Focus" value={0.5} />);
    const root = container.firstElementChild!;
    expect(root).toHaveAttribute('data-tone', 'action');
    expect(root).toHaveAttribute('data-size', 'md');
  });

  it.each<[ProgressRingSize, string, string, string]>([
    ['sm', 'w-(--mk-size-progress-ring-sm)', '0 0 64 64', '7'],
    ['md', 'w-(--mk-size-progress-ring-md)', '0 0 150 150', '9'],
    ['lg', 'w-(--mk-size-progress-ring-lg)', '0 0 280 280', '14'],
    ['xl', 'w-(--mk-size-progress-ring-xl)', '0 0 280 280', '12'],
  ])('sizes the %s ring and its stroke', (size, sizeClass, viewBox, stroke) => {
    const { container } = render(<ProgressRing label="Focus" value={0.5} size={size} />);
    expect(container.firstElementChild!.className).toContain(sizeClass);
    // The token is a maximum: in a narrower container the ring shrinks and stays round.
    expect(container.firstElementChild).toHaveClass('max-w-full', 'aspect-square');
    expect(container.querySelector('svg')).toHaveAttribute('viewBox', viewBox);
    expect(part(container, 'track')).toHaveAttribute('stroke-width', stroke);
  });

  it('eases only the arc colour, with the sheet motion that reduced motion sets to zero (WCAG 2.3.3)', () => {
    const { container } = render(<ProgressRing label="Focus" value={0.5} />);
    const classes = part(container, 'arc')!.getAttribute('class') ?? '';
    expect(classes).toContain('transition-[stroke]');
    expect(classes).toContain('duration-sheet');
    expect(classes).toContain('ease-standard');
  });

  it('draws the md ring with the 150 unit geometry of the side panel timer', () => {
    const { container } = render(<ProgressRing label="Focus" value={0.5} size="md" />);
    const arc = part(container, 'arc')!;
    expect(arc).toHaveAttribute('r', '66');
    expect(arc).toHaveAttribute('transform', 'rotate(-90 75 75)');
    expect(Number(arc.getAttribute('stroke-dasharray'))).toBeCloseTo(2 * Math.PI * 66);
  });

  it('requires a label unless the ring is decorative, and takes none when it is (WCAG 4.1.2)', () => {
    // @ts-expect-error A ring that stands for a value needs its accessible name.
    render(<ProgressRing value={0.5} />);
    // @ts-expect-error A decorative ring is hidden, so it takes no name.
    render(<ProgressRing decorative label="Focus" value={0.5} />);
    // @ts-expect-error The share is required.
    render(<ProgressRing label="Focus" />);
  });

  it('renders no centre without children', () => {
    const { container } = render(<ProgressRing label="Focus" value={0.5} />);
    expect(part(container, 'centre')).toBeNull();
  });

  it('keeps every arc tone at 3:1 on the surface fill, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const role of ['action', 'streak', 'fg-subtle', 'success'] as const)
        expect(
          contrastRatio(tokens.color[mode][role], tokens.color[mode].surface),
          `${role} arc on surface in ${mode}`,
        ).toBeGreaterThanOrEqual(3);
  });
});
