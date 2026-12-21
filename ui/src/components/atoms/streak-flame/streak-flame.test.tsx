import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { StreakFlame, type StreakFlameTier } from '@/components/atoms/streak-flame';

describe('StreakFlame', () => {
  it('is an image named by its label, with a decorative flame and the visible number', () => {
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

  it('plays the flame-grow entrance only when asked, which reduced motion turns into a fade', () => {
    const { rerender } = render(<StreakFlame count={7} label="7 day streak" />);
    expect(screen.getByRole('img').className).not.toContain('animate-flame-grow');
    rerender(<StreakFlame count={8} grow label="8 day streak" />);
    expect(screen.getByRole('img').className).toContain('animate-flame-grow');
  });
});
