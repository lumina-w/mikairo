import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CoinAmount } from '@/components/atoms/coin-amount';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

describe('CoinAmount', () => {
  it('is an image named by its label, with the coin and the signed number only seen (WCAG 1.1.1, 1.3.1)', () => {
    const { container } = render(<CoinAmount amount={20} label="20 coins earned" locale="en-US" />);
    const amount = screen.getByRole('img', { name: '20 coins earned' });
    expect(amount).toHaveTextContent(/^\+20$/);
    expect(container.querySelector('img')).toHaveAttribute('alt', '');
  });

  it('shows coins earned with a plus sign in reward-text (WCAG 1.4.1)', () => {
    render(<CoinAmount amount={20} label="20 coins earned" locale="en-US" />);
    const amount = screen.getByRole('img');
    expect(amount).toHaveTextContent(/^\+20$/);
    expect(amount).toHaveAttribute('data-sign', 'gain');
    expect(amount.className).toContain('text-reward-text');
  });

  it('shows coins spent with a minus sign in fg-muted (WCAG 1.4.1)', () => {
    render(<CoinAmount amount={-40} label="40 coins spent" locale="en-US" />);
    const amount = screen.getByRole('img');
    expect(amount).toHaveTextContent(/^-40$/);
    expect(amount).toHaveAttribute('data-sign', 'spend');
    expect(amount.className).toContain('text-fg-muted');
  });

  it('shows zero without a sign', () => {
    render(<CoinAmount amount={0} label="No coins" locale="en-US" />);
    const amount = screen.getByRole('img');
    expect(amount).toHaveTextContent(/^0$/);
    expect(amount).toHaveAttribute('data-sign', 'zero');
  });

  it('formats the number with Intl in the locale it is given and drops a fraction', () => {
    const { rerender } = render(<CoinAmount amount={1500} label="1500 coins" locale="de-DE" />);
    expect(screen.getByRole('img')).toHaveTextContent(/^\+1\.500$/);
    rerender(<CoinAmount amount={-9.8} label="9 coins spent" locale="en-US" />);
    expect(screen.getByRole('img')).toHaveTextContent(/^-9$/);
  });

  it('keeps the number on one line in tabular figures', () => {
    render(<CoinAmount amount={250} label="250 coins earned" locale="en-US" />);
    for (const name of ['tabular-nums', 'whitespace-nowrap', 'text-sm'])
      expect(screen.getByRole('img').className).toContain(name);
  });

  it('requires a label', () => {
    // @ts-expect-error The amount in words is required.
    render(<CoinAmount amount={20} />);
  });

  it('is not focusable', () => {
    const { container } = render(<CoinAmount amount={20} label="20 coins earned" />);
    expect(container.querySelector('[tabindex]')).toBeNull();
  });

  it('keeps the gain and the spend colours at 4.5:1 on the surfaces, in both themes (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const text of ['reward-text', 'fg-muted'] as const)
        for (const surface of ['bg', 'surface'] as const)
          expect(
            contrastRatio(tokens.color[mode][text], tokens.color[mode][surface]),
            `${text} on ${surface} in ${mode}`,
          ).toBeGreaterThanOrEqual(4.5);
  });
});
