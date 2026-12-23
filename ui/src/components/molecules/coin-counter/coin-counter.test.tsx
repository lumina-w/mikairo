import { readFileSync } from 'node:fs';
import { fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { CoinCounter, type CoinCounterProps } from '@/components/molecules/coin-counter';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const required: CoinCounterProps = { balance: 120, label: '120 coins', locale: 'en-US' };

describe('CoinCounter', () => {
  it('renders on the server as an image named by its label', () => {
    const html = renderToStaticMarkup(<CoinCounter {...required} />);
    expect(html).toContain('role="img"');
    expect(html).toContain('aria-label="120 coins"');
  });

  it('is one image named by the label, with the balance in tabular figures and no focus (WCAG 1.1.1)', () => {
    render(<CoinCounter {...required} />);
    const counter = screen.getByRole('img', { name: '120 coins' });
    expect(counter).toHaveTextContent(/^120$/);
    expect(counter).not.toHaveAttribute('tabindex');
    expect(counter).toHaveClass(
      'h-control-sm',
      'rounded-full',
      'border',
      'tabular-nums',
      'whitespace-nowrap',
      'font-(weight:--mk-font-weight-semibold)',
    );
  });

  it('draws the package coin as a decorative image before the number', () => {
    render(<CoinCounter {...required} />);
    const coin = screen.getByRole('img', { name: '120 coins' }).querySelector('img');
    expect(coin).toHaveAttribute('alt', '');
    expect(coin).toHaveClass('size-(--mk-size-icon-coin)');
    expect(screen.getByRole('img', { name: '120 coins' }).firstElementChild).toBe(coin);
  });

  it.each([
    ['en-US', 12480, '12,480'],
    ['es-CO', 12480, '12.480'],
    ['en-US', 0, '0'],
    ['en-US', 7.6, '8'],
  ])('formats the balance for %s: %d as %s', (locale, balance, shown) => {
    render(<CoinCounter balance={balance} label="Balance" locale={locale} />);
    expect(screen.getByRole('img', { name: 'Balance' })).toHaveTextContent(
      new RegExp(`^${shown}$`),
    );
  });

  it('rests on surface with the default border when there is no gain', () => {
    render(<CoinCounter {...required} />);
    const counter = screen.getByRole('img', { name: '120 coins' });
    expect(counter).toHaveClass('border-border', 'bg-surface');
    expect(counter).not.toHaveAttribute('data-earning');
    expect(counter.querySelector('[data-gain]')).toBeNull();
  });

  it('turns gold and raises the gain in figures, not by colour alone (WCAG 1.4.1)', () => {
    render(<CoinCounter {...required} balance={130} gain={10} label="130 coins" />);
    const counter = screen.getByRole('img', { name: '130 coins' });
    expect(counter).toHaveAttribute('data-earning');
    expect(counter).toHaveClass('border-reward', 'bg-reward-subtle');
    const gain = counter.querySelector('[data-gain]');
    expect(gain).toHaveTextContent(/^\+10$/);
    expect(gain).toHaveAttribute('aria-hidden', 'true');
    expect(gain).toHaveClass('animate-coin-rise', 'text-reward-text', 'absolute');
  });

  it('only fades the gain in under reduced motion, through the shared coin-rise rule (WCAG 2.3.3)', () => {
    const theme = readFileSync('src/styles/theme.css', 'utf8');
    const reduced = theme.split('@media (prefers-reduced-motion: reduce)')[1] ?? '';
    expect(reduced).toMatch(
      /\.animate-coin-rise,[\s\S]*?\{\s*animation: fade-in var\(--mk-motion-reduced-fade\) linear;/,
    );
  });

  it('keeps the number and the gain at 4.5:1 on what they sit on, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const [fg, bg] of [
        ['fg', 'surface'],
        ['fg', 'reward-subtle'],
        ['reward-text', 'bg'],
        ['reward-text', 'surface'],
      ] as const)
        expect(
          contrastRatio(color[fg], color[bg]),
          `${fg} on ${bg} in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('formats the gain with the locale', () => {
    render(<CoinCounter balance={2500} gain={1000} label="Saldo" locale="es-CO" />);
    expect(
      screen.getByRole('img', { name: 'Saldo' }).querySelector('[data-gain]'),
    ).toHaveTextContent(/^\+1\.000$/);
  });

  it.each([0, -50])('never animates a gain of %d, so a loss is not shown', (gain) => {
    render(<CoinCounter {...required} gain={gain} />);
    const counter = screen.getByRole('img', { name: '120 coins' });
    expect(counter).toHaveClass('bg-surface');
    expect(counter.querySelector('[data-gain]')).toBeNull();
  });

  it('is not a live region, so the product announces a gain once through its toast (WCAG 4.1.3)', () => {
    const { container } = render(<CoinCounter {...required} balance={130} gain={10} />);
    expect(container.querySelector('[aria-live], [role="status"], [role="alert"]')).toBeNull();
  });

  it('calls onGainEnd when the gain has finished rising', () => {
    const onGainEnd = vi.fn();
    render(<CoinCounter {...required} balance={130} gain={10} onGainEnd={onGainEnd} />);
    const gain = screen.getByRole('img', { name: '120 coins' }).querySelector('[data-gain]');
    // jsdom has no AnimationEvent, so React listens for the prefixed name of the event.
    fireEvent(gain!, new Event('webkitAnimationEnd', { bubbles: true }));
    expect(onGainEnd).toHaveBeenCalledTimes(1);
  });

  it('plays the rise again for a new gain, and rests once the product clears it', () => {
    const { rerender } = render(<CoinCounter {...required} balance={130} gain={10} />);
    const counter = screen.getByRole('img', { name: '120 coins' });
    const first = counter.querySelector('[data-gain]');
    rerender(<CoinCounter {...required} balance={135} gain={5} />);
    const second = counter.querySelector('[data-gain]');
    expect(second).not.toBe(first);
    expect(second).toHaveTextContent(/^\+5$/);
    rerender(<CoinCounter {...required} balance={135} />);
    expect(counter.querySelector('[data-gain]')).toBeNull();
    expect(counter).toHaveClass('bg-surface');
  });

  it('requires the balance, its label and the locale', () => {
    // Only the types are checked: the elements are created, never rendered.
    // @ts-expect-error The accessible name with the balance is required.
    expect(<CoinCounter balance={120} locale="en-US" />).toBeTruthy();
    // @ts-expect-error The locale that formats the balance is required.
    expect(<CoinCounter balance={120} label="120 coins" />).toBeTruthy();
  });
});
