import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import {
  FreezeCard,
  type FreezeCardDay,
  type FreezeCardLabels,
} from '@/components/organisms/freeze-card';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

const labels: FreezeCardLabels = {
  title: 'Streak freezes',
  description: 'A freeze protects a failed day of a daily habit.',
  held: '2 of 3 held',
  price: 'Costs 100 coins',
  buy: 'Buy',
  days: 'Days you can protect',
  daysEmpty: 'No failed day to protect right now.',
  protect: 'Protect',
};

const day = (overrides: Partial<FreezeCardDay> = {}): FreezeCardDay => ({
  id: 'reading-21',
  title: 'Reading',
  description: 'Monday 21',
  onProtect: () => undefined,
  ...overrides,
});

describe('FreezeCard', () => {
  it('renders on the server as a section with its title, held count, price and Buy', () => {
    const html = renderToStaticMarkup(
      <FreezeCard held={2} price={100} labels={labels} onBuy={() => undefined} locale="en" />,
    );
    expect(html).toContain('<section');
    expect(html).toContain('Streak freezes');
    expect(html).toContain('-100');
    expect(html).toContain('Buy');
  });

  it('is a section named by its heading, at the level of its place (WCAG 1.3.1)', () => {
    render(
      <FreezeCard held={2} price={100} labels={labels} onBuy={() => undefined} headingLevel={3} />,
    );
    const section = screen.getByRole('region', { name: 'Streak freezes' });
    expect(
      within(section).getByRole('heading', { level: 3, name: 'Streak freezes' }),
    ).toBeVisible();
    expect(within(section).getAllByRole('heading')).toHaveLength(1);
  });

  it('draws the freezes held as slots named by the held count, out of the most allowed (WCAG 1.1.1)', () => {
    const { container } = render(
      <FreezeCard held={2} max={3} price={100} labels={labels} onBuy={() => undefined} />,
    );
    const slots = screen.getByRole('img', { name: '2 of 3 held' });
    expect(slots.querySelectorAll('[data-state="filled"]')).toHaveLength(2);
    expect(slots.querySelectorAll('[data-state="empty"]')).toHaveLength(1);
    expect(container.querySelector('[data-part="held"] [aria-hidden="true"]')).toHaveTextContent(
      '2 of 3 held',
    );
  });

  it('shows the price as a CoinAmount named by the price label (WCAG 1.1.1)', () => {
    render(<FreezeCard held={1} price={100} labels={labels} onBuy={() => undefined} locale="en" />);
    const price = screen.getByRole('img', { name: 'Costs 100 coins' });
    expect(price).toHaveTextContent('-100');
    expect(price).toHaveAttribute('data-sign', 'spend');
  });

  it('buys with the primary Buy button, from the pointer and the keyboard (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    const onBuy = vi.fn();
    render(<FreezeCard held={1} price={100} labels={labels} onBuy={onBuy} />);
    const buy = screen.getByRole('button', { name: 'Buy' });
    expect(buy).toHaveClass('bg-action');
    expect(buy.querySelector('svg')).not.toBeNull();
    await user.click(buy);
    buy.focus();
    await user.keyboard('{Enter}');
    expect(onBuy).toHaveBeenCalledTimes(2);
  });

  it.each([
    'Not enough coins: you have 40 of 100',
    'You already hold the most freezes',
    'Needs a connection',
  ])(
    'keeps Buy focusable and inert with the reason "%s" in its Tooltip (WCAG 4.1.2)',
    async (reason) => {
      const user = userEvent.setup();
      const onBuy = vi.fn();
      render(
        <FreezeCard
          held={3}
          price={100}
          labels={labels}
          onBuy={onBuy}
          buyDisabledReason={reason}
        />,
      );
      const buy = screen.getByRole('button', { name: 'Buy' });
      expect(buy).toHaveAttribute('aria-disabled', 'true');
      expect(buy).not.toBeDisabled();
      expect(buy).toHaveAccessibleDescription(reason);
      await user.tab();
      expect(buy).toHaveFocus();
      expect(await screen.findByText(reason, { selector: '[data-side]' })).toBeVisible();
      await user.click(buy);
      expect(onBuy).not.toHaveBeenCalled();
    },
  );

  it('marks Buy busy while the purchase runs (WCAG 4.1.2)', () => {
    render(
      <FreezeCard
        held={1}
        price={100}
        labels={labels}
        onBuy={() => undefined}
        buyLoadingReason="Buying a freeze"
      />,
    );
    const buy = screen.getByRole('button', { name: /Buy/ });
    expect(buy).toHaveAttribute('aria-busy', 'true');
    expect(buy).toHaveAttribute('aria-disabled', 'true');
  });

  it('lists the days a freeze can protect in a list named by its title, each with a Protect button in its row (WCAG 1.3.1, 2.4.6)', async () => {
    const user = userEvent.setup();
    const onProtect = vi.fn();
    render(
      <FreezeCard
        held={1}
        price={100}
        labels={labels}
        onBuy={() => undefined}
        days={[day({ onProtect }), day({ id: 'water-22', title: 'Water' })]}
      />,
    );
    const list = screen.getByRole('list', { name: 'Days you can protect' });
    const rows = within(list).getAllByRole('listitem');
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent('Reading');
    await user.click(within(rows[0] as HTMLElement).getByRole('button', { name: 'Protect' }));
    expect(onProtect).toHaveBeenCalledTimes(1);
  });

  it('keeps a Protect button inert with its reason, or busy while it runs (WCAG 4.1.2)', () => {
    render(
      <FreezeCard
        held={0}
        price={100}
        labels={labels}
        onBuy={() => undefined}
        days={[
          day({ disabledReason: 'Buy a freeze first' }),
          day({ id: 'water-22', title: 'Water', loadingReason: 'Protecting the day' }),
        ]}
      />,
    );
    const [first, second] = screen.getAllByRole('button', { name: /Protect/ });
    expect(first).toHaveAttribute('aria-disabled', 'true');
    expect(first).not.toHaveAttribute('aria-busy');
    expect(second).toHaveAttribute('aria-busy', 'true');
  });

  it('says when no day can be protected, and hides the list without a message', () => {
    const { rerender } = render(
      <FreezeCard held={1} price={100} labels={labels} onBuy={() => undefined} />,
    );
    expect(screen.getByText('No failed day to protect right now.')).toBeVisible();
    expect(screen.queryByRole('list')).toBeNull();
    rerender(
      <FreezeCard
        held={1}
        price={100}
        labels={{ ...labels, daysEmpty: undefined }}
        onBuy={() => undefined}
      />,
    );
    expect(screen.queryByText('Days you can protect')).toBeNull();
  });

  it('wraps the price and Buy under the slots on a narrow card (WCAG 1.4.10)', () => {
    const { container } = render(
      <FreezeCard held={1} price={100} labels={labels} onBuy={() => undefined} />,
    );
    expect(container.querySelector('[data-part="buy"]')?.parentElement).toHaveClass('flex-wrap');
  });

  it('keeps its text at 4.5:1 on surface, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const color = tokens.color[mode];
      for (const text of ['fg', 'fg-muted'] as const)
        expect(
          contrastRatio(color[text], color.surface),
          `${text} on surface in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
    }
  });
});
