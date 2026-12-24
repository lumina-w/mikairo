import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TimeDisplay, type TimeDisplaySize } from '@/components/atoms/time-display';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const digits = (container: HTMLElement) =>
  container.querySelector('[aria-hidden="true"]')?.textContent;

describe('TimeDisplay', () => {
  it('shows mm:ss digits hidden from assistive technology, which reads the label (WCAG 1.1.1, 1.3.1)', () => {
    const { container } = render(<TimeDisplay value={1878} label="31 minutes 18 seconds" />);
    expect(digits(container)).toBe('31:18');
    expect(screen.getByText('31 minutes 18 seconds')).toHaveClass('sr-only');
    const root = container.firstElementChild!;
    expect(root).not.toHaveAttribute('role');
    expect(root).not.toHaveAttribute('aria-live');
  });

  it('adds the hours from one hour on in auto format', () => {
    const { container, rerender } = render(<TimeDisplay value={3599} label="t" />);
    expect(digits(container)).toBe('59:59');
    rerender(<TimeDisplay value={3600} label="t" />);
    expect(digits(container)).toBe('1:00:00');
    rerender(<TimeDisplay value={45296} label="t" />);
    expect(digits(container)).toBe('12:34:56');
  });

  it('follows a forced format', () => {
    const { container, rerender } = render(<TimeDisplay value={65} format="h:mm:ss" label="t" />);
    expect(digits(container)).toBe('0:01:05');
    rerender(<TimeDisplay value={4500} format="mm:ss" label="t" />);
    expect(digits(container)).toBe('75:00');
  });

  it('takes milliseconds and rounds down by default, up for a countdown', () => {
    const { container, rerender } = render(<TimeDisplay value={59_400} unit="ms" label="t" />);
    expect(digits(container)).toBe('00:59');
    rerender(<TimeDisplay value={59_400} unit="ms" rounding="ceil" label="t" />);
    expect(digits(container)).toBe('01:00');
    rerender(<TimeDisplay value={400} unit="ms" rounding="ceil" label="t" />);
    expect(digits(container)).toBe('00:01');
  });

  it('shows zero for a negative or missing duration', () => {
    const { container, rerender } = render(<TimeDisplay value={-5} label="t" />);
    expect(digits(container)).toBe('00:00');
    rerender(<TimeDisplay value={Number.NaN} label="t" />);
    expect(digits(container)).toBe('00:00');
  });

  it('formats the digits in the numbering system of the locale', () => {
    const { container } = render(<TimeDisplay value={75} locale="ar-EG" label="t" />);
    expect(digits(container)).toBe('٠١:١٥');
  });

  it('is a timer region with announcements off by default (WCAG 2.2.2, 4.1.3)', () => {
    render(<TimeDisplay value={60} label="1 minute left" timer />);
    const region = screen.getByRole('timer');
    expect(region).toHaveAttribute('aria-live', 'off');
    expect(region).toHaveAttribute('aria-atomic', 'true');
    expect(region).toHaveTextContent('1 minute left');
  });

  it('announces a timer politely when asked (WCAG 4.1.3)', () => {
    render(<TimeDisplay value={60} label="1 minute left" timer live="polite" />);
    expect(screen.getByRole('timer')).toHaveAttribute('aria-live', 'polite');
  });

  it('uses tabular semibold digits on one line in the sans face by default', () => {
    const { container } = render(<TimeDisplay value={60} label="t" />);
    const root = container.firstElementChild!;
    for (const name of [
      'tabular-nums',
      'whitespace-nowrap',
      'font-(weight:--mk-font-weight-semibold)',
      'font-sans',
      'text-timer',
    ])
      expect(root.className).toContain(name);
    expect(root).toHaveAttribute('data-size', 'lg');
  });

  it('switches to the mono face', () => {
    const { container } = render(<TimeDisplay value={60} font="mono" label="t" />);
    expect(container.firstElementChild!.className).toContain('font-mono');
  });

  it.each<[TimeDisplaySize, string]>([
    ['sm', 'text-xl'],
    ['md', 'text-kpi'],
    ['lg', 'text-timer'],
    ['xl', 'text-timer-lg'],
  ])('sizes the %s digits with their type token', (size, name) => {
    const { container } = render(<TimeDisplay value={60} size={size} label="t" />);
    expect(container.firstElementChild!.className.split(' ')).toContain(name);
  });

  it('requires a label and takes live only on a timer', () => {
    // @ts-expect-error The duration in words is required.
    render(<TimeDisplay value={60} />);
    // @ts-expect-error `live` needs `timer`.
    render(<TimeDisplay value={60} label="t" live="polite" />);
    // @ts-expect-error The duration is required.
    render(<TimeDisplay label="t" />);
  });

  it('keeps the digits in the fg colour', () => {
    const { container } = render(<TimeDisplay value={60} label="t" size="xl" font="mono" />);
    expect(container.firstElementChild!.className.split(' ')).toEqual(
      expect.arrayContaining(['text-fg', 'text-timer-lg', 'font-mono']),
    );
  });

  it('keeps the digits at 4.5:1 on bg and surface, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const fill of ['bg', 'surface'] as const)
        expect(
          contrastRatio(tokens.color[mode].fg, tokens.color[mode][fill]),
          `fg on ${fill} in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
  });

  it('grows with the text size, on one line and with no fixed box (WCAG 1.4.4)', () => {
    const { container } = render(<TimeDisplay value={4512} label="t" />);
    const root = container.firstElementChild!;
    expect(root.className.split(' ')).toEqual(
      expect.arrayContaining(['inline-block', 'whitespace-nowrap', 'text-timer']),
    );
    expect(root.className).not.toMatch(/(^|\s)(h|w|max-h|max-w|size)-/);
    expect(root.className).not.toMatch(/(^|\s)(truncate|overflow-hidden)(\s|$)/);
  });
});
