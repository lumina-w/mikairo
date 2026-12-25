import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  WalletBalanceCard,
  type WalletBalanceCardProps,
} from '@/components/organisms/wallet-balance-card';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const base: WalletBalanceCardProps = {
  title: 'Balance',
  balance: 1240,
  balanceLabel: '1,240 coins',
  locale: 'en-US',
};

describe('WalletBalanceCard', () => {
  it('is a section named by its title, with the balance as a named image (WCAG 1.1.1, 1.3.1)', () => {
    render(<WalletBalanceCard {...base} />);
    const region = screen.getByRole('region', { name: 'Balance' });
    expect(region).toHaveClass('bg-reward-subtle');
    const balance = screen.getByRole('img', { name: '1,240 coins' });
    expect(region).toContainElement(balance);
    expect(balance).toHaveTextContent('1,240');
    expect(balance.querySelector('img')).toHaveAttribute('alt', '');
  });

  it('formats the balance with the locale and drops a fraction', () => {
    render(
      <WalletBalanceCard
        {...base}
        balance={12400.7}
        balanceLabel="12.400 monedas"
        locale="es-CO"
      />,
    );
    expect(screen.getByRole('img', { name: '12.400 monedas' })).toHaveTextContent('12.400');
  });

  it('shows a zero balance', () => {
    render(<WalletBalanceCard {...base} balance={0} balanceLabel="0 coins" />);
    expect(screen.getByRole('img', { name: '0 coins' })).toHaveTextContent('0');
  });

  it('renders the title as an h2 by default and as an h3 when asked (WCAG 1.3.1)', () => {
    const { unmount } = render(<WalletBalanceCard {...base} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Balance' })).toHaveClass(
      'text-reward-text',
    );
    unmount();
    render(<WalletBalanceCard {...base} headingLevel="h3" />);
    expect(screen.getByRole('heading', { level: 3, name: 'Balance' })).toBeInTheDocument();
  });

  it('has no slots and takes no focus without ways to earn or actions (WCAG 2.4.3)', async () => {
    const user = userEvent.setup();
    render(<WalletBalanceCard {...base} />);
    expect(document.querySelector('[data-part="ways-to-earn"]')).toBeNull();
    expect(document.querySelector('[data-part="actions"]')).toBeNull();
    await user.tab();
    expect(document.body).toHaveFocus();
  });

  it('shows the ways to earn after the balance', () => {
    render(
      <WalletBalanceCard
        {...base}
        waysToEarn={
          <ul aria-label="How to earn">
            <li>+2 minimum</li>
            <li>+10 session</li>
          </ul>
        }
      />,
    );
    const list = screen.getByRole('list', { name: 'How to earn' });
    expect(list.parentElement).toHaveAttribute('data-part', 'ways-to-earn');
    expect(list.parentElement).toHaveClass('flex-wrap');
    const balance = screen.getByRole('img', { name: '1,240 coins' });
    expect(balance.compareDocumentPosition(list) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('puts the actions last and lets them take the focus (WCAG 2.4.3)', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    render(
      <WalletBalanceCard
        {...base}
        waysToEarn={<span>+2 minimum</span>}
        actions={
          <button type="button" onClick={onClick}>
            See activity
          </button>
        }
      />,
    );
    const action = screen.getByRole('button', { name: 'See activity' });
    expect(action.parentElement).toHaveAttribute('data-part', 'actions');
    expect(screen.getByRole('region').lastElementChild).toBe(action.parentElement);
    await user.tab();
    expect(action).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('keeps the layout classes the product passes', () => {
    render(<WalletBalanceCard {...base} className="col-span-2" />);
    expect(screen.getByRole('region')).toHaveClass('col-span-2', 'rounded-sheet');
  });

  it('keeps the title and the balance at 4.5:1 on the card, in both themes (WCAG 1.4.3)', () => {
    render(<WalletBalanceCard {...base} />);
    expect(screen.getByRole('heading', { name: 'Balance' })).toHaveClass('text-reward-text');
    expect(screen.getByRole('img', { name: '1,240 coins' })).toHaveClass('text-fg');
    for (const mode of ['light', 'dark'] as const)
      for (const role of ['reward-text', 'fg'] as const)
        expect(
          contrastRatio(tokens.color[mode][role], tokens.color[mode]['reward-subtle']),
          `${role} on reward-subtle in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
  });
});
