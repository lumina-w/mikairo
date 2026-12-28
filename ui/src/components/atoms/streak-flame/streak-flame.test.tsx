import { readFileSync } from 'node:fs';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  StreakFlame,
  type StreakFlameTier,
  type StreakFlameUnit,
} from '@/components/atoms/streak-flame';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('StreakFlame', () => {
  it('is an image named by its label, with a decorative flame and the visible number (WCAG 1.1.1, 1.4.1, 4.1.2)', () => {
    render(<StreakFlame count={14} label="14 day streak" />);
    const flame = screen.getByRole('img', { name: '14 day streak' });
    expect(flame.tagName).toBe('SPAN');
    expect(flame).toHaveTextContent(/^14$/);
    const icon = flame.querySelector('svg');
    expect(icon).toHaveAttribute('aria-hidden', 'true');
    expect(icon).toHaveAttribute('focusable', 'false');
    expect(flame.firstElementChild).toBe(icon);
    expect(flame).not.toHaveAttribute('tabindex');
    for (const name of [
      'tabular-nums',
      'whitespace-nowrap',
      'font-(weight:--mk-font-weight-semibold)',
    ])
      expect(flame.className).toContain(name);
  });

  it.each<[number, StreakFlameTier, string, string]>([
    [0, '0', 'size-(--mk-size-icon-streak-sm)', 'text-caption'],
    [1, '1', 'size-(--mk-size-icon-streak-sm)', 'text-caption'],
    [6, '1', 'size-(--mk-size-icon-streak-sm)', 'text-caption'],
    [7, '7', 'size-(--mk-size-icon-sm)', 'text-caption'],
    [29, '7', 'size-(--mk-size-icon-sm)', 'text-caption'],
    [30, '30', 'size-(--mk-size-icon-md)', 'text-base'],
    [89, '30', 'size-(--mk-size-icon-md)', 'text-base'],
    [90, '90', 'size-(--mk-size-icon-streak-lg)', 'text-xl'],
    [365, '90', 'size-(--mk-size-icon-streak-lg)', 'text-xl'],
  ])('grows a %i day streak to the %s step', (count, tier, icon, number) => {
    render(<StreakFlame count={count} label={`${count} day streak`} />);
    const flame = screen.getByRole('img');
    expect(flame).toHaveAttribute('data-tier', tier);
    expect(flame.querySelector('svg')?.getAttribute('class')).toContain(icon);
    expect(flame.lastElementChild?.className).toBe(number);
  });

  it.each<[StreakFlameUnit, number, StreakFlameTier]>([
    ['weeks', 1, '1'],
    ['weeks', 3, '1'],
    ['weeks', 4, '7'],
    ['weeks', 12, '30'],
    ['weeks', 25, '30'],
    ['weeks', 26, '90'],
    ['months', 2, '1'],
    ['months', 3, '7'],
    ['months', 6, '30'],
    ['months', 12, '90'],
  ])('grows a streak in %s at its own thresholds: %i reaches the %s step', (unit, count, tier) => {
    render(<StreakFlame count={count} label={`${count} ${unit}`} unit={unit} />);
    const flame = screen.getByRole('img');
    expect(flame).toHaveAttribute('data-tier', tier);
    expect(flame).toHaveAttribute('data-unit', unit);
    expect(flame).toHaveTextContent(new RegExp(`^${count}$`));
  });

  it('counts days by default', () => {
    render(<StreakFlame count={12} label="12 day streak" />);
    expect(screen.getByRole('img')).toHaveAttribute('data-unit', 'days');
  });

  it('is unlit at 0: subtle colour and no fill', () => {
    render(<StreakFlame count={0} label="No streak" />);
    const flame = screen.getByRole('img', { name: 'No streak' });
    expect(flame).toHaveTextContent(/^0$/);
    expect(flame.className).toContain('text-fg-subtle');
    expect(flame.className).not.toContain('bg-streak-subtle');
    expect(flame.querySelector('svg')?.getAttribute('class')).not.toContain('text-streak');
  });

  it('is lit without a pill from 1 to 6 days, and on the streak pill from 7 days', () => {
    const { rerender } = render(<StreakFlame count={3} label="3 day streak" />);
    const flame = screen.getByRole('img');
    expect(flame.className).toContain('text-streak-text');
    expect(flame.className).not.toContain('bg-streak-subtle');
    expect(flame.querySelector('svg')?.getAttribute('class')).toContain('text-streak');
    rerender(<StreakFlame count={12} label="12 day streak" />);
    expect(flame.className).toContain('bg-streak-subtle');
    expect(flame.className).toContain('text-streak-text');
  });

  it('never shows a negative count', () => {
    render(<StreakFlame count={-3} label="No streak" />);
    expect(screen.getByRole('img')).toHaveTextContent(/^0$/);
    expect(screen.getByRole('img')).toHaveAttribute('data-tier', '0');
  });

  it('formats the number in the given locale', () => {
    const { rerender } = render(<StreakFlame count={1200} label="1200 day streak" locale="en" />);
    expect(screen.getByRole('img')).toHaveTextContent('1,200');
    rerender(<StreakFlame count={1200} label="Racha de 1200 días" locale="de" />);
    expect(screen.getByRole('img')).toHaveTextContent('1.200');
  });

  it('plays the flame-grow entrance only when asked, which reduced motion turns into a fade (WCAG 2.3.3)', () => {
    const { rerender } = render(<StreakFlame count={7} label="7 day streak" />);
    expect(screen.getByRole('img').className).not.toContain('animate-flame-grow');
    rerender(<StreakFlame count={8} grow label="8 day streak" />);
    expect(screen.getByRole('img').className).toContain('animate-flame-grow');
    expect(readFileSync('src/styles/theme.css', 'utf8')).toMatch(
      /\.animate-flame-grow,[^{]*\{\s*animation: fade-in/,
    );
  });

  it('keeps the number at 4.5:1 on the page and on its pill, in both themes (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const c = tokens.color[mode];
      for (const fill of [c.bg, c.surface, c['streak-subtle']])
        expect(contrastRatio(c['streak-text'], fill), `lit in ${mode}`).toBeGreaterThanOrEqual(4.5);
      for (const fill of [c.bg, c.surface])
        expect(contrastRatio(c['fg-subtle'], fill), `unlit in ${mode}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('writes the unit after the number when nothing near says it', () => {
    render(<StreakFlame count={4} unit="months" unitLabel="months" label="4 month streak" />);
    expect(screen.getByRole('img', { name: '4 month streak' })).toHaveTextContent('4 months');
  });
});
