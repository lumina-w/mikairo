import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import {
  GroupResultCard,
  type GroupResultCardProps,
} from '@/components/organisms/group-result-card';

const base: GroupResultCardProps = {
  title: 'All habits',
  description: 'Week 46, Nov 9 to 15',
  result: 'approved',
  resultLabel: 'Approved',
  locale: 'en-US',
  compliancePct: 90,
  complianceLabel: 'Compliance',
  complianceDetail: '27 of 30 due, 27 required',
  averagePct: 84,
  averageLabel: 'Average',
  habitsApproved: 4,
  habitsLabel: 'Habits approved',
  habitsDetail: 'Of 6, 1 not evaluated',
  bestStreak: 12,
  bestStreakLabel: 'Best streak',
  freezesUsed: 1,
  freezesLabel: 'Freezes used',
  coins: 120,
  coinsLabel: 'Coins earned',
};

const figure = (label: string) =>
  screen.getByText(label).closest('p')!.parentElement as HTMLElement;

describe('GroupResultCard', () => {
  it('is a region named by its title heading, with the heading level asked for (WCAG 1.3.1, 2.4.6)', () => {
    const { rerender } = render(<GroupResultCard {...base} />);
    const region = screen.getByRole('region', { name: 'All habits' });
    expect(within(region).getByRole('heading', { level: 2, name: 'All habits' })).toBeVisible();
    expect(within(region).getByText('Week 46, Nov 9 to 15')).toBeInTheDocument();
    rerender(<GroupResultCard {...base} headingLevel={3} />);
    expect(screen.getByRole('heading', { level: 3, name: 'All habits' })).toBeInTheDocument();
  });

  it.each([
    ['approved', 'Approved', 'success'],
    ['approved_target', 'Approved at target', 'gold'],
    ['failed', 'Failed', 'danger'],
  ] as const)('shows the %s result in words and tone', (result, label, tone) => {
    const { container } = render(<GroupResultCard {...base} result={result} resultLabel={label} />);
    expect(screen.getByText(label).closest('[data-tone]')).toHaveAttribute('data-tone', tone);
    expect(container.querySelector('[data-result]')).toHaveAttribute('data-result', result);
  });

  it('warns instead of failing while the period is open, in the pill and in the bar', () => {
    const { container, rerender } = render(
      <GroupResultCard {...base} result="failed" resultLabel="Failed" minimumPct={90} />,
    );
    const bar = () => container.querySelector('[data-part="compliance-bar"]');
    expect(bar()).toHaveAttribute('data-tone', 'danger');
    rerender(
      <GroupResultCard
        {...base}
        result="failed"
        resultLabel="In progress"
        period="open"
        minimumPct={90}
      />,
    );
    expect(bar()).toHaveAttribute('data-tone', 'warning');
    expect(screen.getByText('In progress').closest('[data-tone]')).toHaveAttribute(
      'data-tone',
      'warning',
    );
    rerender(<GroupResultCard {...base} period="open" minimumPct={90} />);
    expect(bar()).toHaveAttribute('data-tone', 'success');
  });

  it('marks the minimum on the compliance bar, hidden from assistive technology, or draws none', () => {
    const { container, rerender } = render(<GroupResultCard {...base} minimumPct={90} />);
    const bar = container.querySelector('[data-part="compliance-bar"]');
    expect(bar).toHaveAttribute('aria-hidden', 'true');
    expect(bar?.querySelector('[data-part="mark"]')).toHaveStyle({ left: '90%' });
    rerender(<GroupResultCard {...base} />);
    expect(container.querySelector('[data-part="compliance-bar"]')).not.toBeInTheDocument();
  });

  it('shows the six figures, each next to its label, formatted in the locale (WCAG 1.3.1, 2.4.6)', () => {
    render(<GroupResultCard {...base} />);
    expect(within(figure('Compliance')).getByText('90%')).toBeInTheDocument();
    expect(within(figure('Compliance')).getByText('27 of 30 due, 27 required')).toBeInTheDocument();
    expect(within(figure('Average')).getByText('84%')).toBeInTheDocument();
    expect(within(figure('Habits approved')).getByText('4')).toBeInTheDocument();
    expect(within(figure('Habits approved')).getByText('Of 6, 1 not evaluated')).toBeVisible();
    expect(within(figure('Best streak')).getByText('12 days')).toBeInTheDocument();
    expect(within(figure('Freezes used')).getByText('1')).toBeInTheDocument();
    expect(within(figure('Coins earned')).getByText('120')).toBeInTheDocument();
    expect(figure('Coins earned')).toHaveAttribute('data-variant', 'coins');
  });

  it('reads bad figures as zero and keeps negative coins', () => {
    render(
      <GroupResultCard
        {...base}
        compliancePct={Number.NaN}
        bestStreak={-2}
        coins={-15}
        locale="en-US"
      />,
    );
    expect(within(figure('Compliance')).getByText('0%')).toBeInTheDocument();
    expect(within(figure('Best streak')).getByText('0 days')).toBeInTheDocument();
    expect(within(figure('Coins earned')).getByText('-15')).toBeInTheDocument();
  });

  it('renders the product content under the figures and takes no focus', () => {
    const { container } = render(
      <GroupResultCard {...base}>
        <p>One habit is not evaluated this week.</p>
      </GroupResultCard>,
    );
    expect(screen.getByText('One habit is not evaluated this week.')).toBeInTheDocument();
    expect(container.querySelector('button, a, [tabindex]')).not.toBeInTheDocument();
  });

  it('explains the result, the compliance and the average from info buttons (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    render(
      <GroupResultCard
        {...base}
        resultInfo={{ label: 'What the result means', content: 'From 90% it is approved.' }}
        complianceInfo={{ label: 'About the compliance', content: 'Met out of due.' }}
        averageInfo={{ label: 'About the average', content: 'The mean of every habit.' }}
      />,
    );
    for (const [name, text] of [
      ['What the result means', 'From 90% it is approved.'],
      ['About the compliance', 'Met out of due.'],
      ['About the average', 'The mean of every habit.'],
    ] as const) {
      await user.click(screen.getByRole('button', { name }));
      expect(await screen.findByText(text)).toBeInTheDocument();
      await user.keyboard('{Escape}');
    }
  });

  it('writes each result in words with its own icon, not only in a colour (WCAG 1.4.1)', () => {
    const icons = new Set<string>();
    for (const [result, label] of [
      ['approved', 'Approved'],
      ['approved_target', 'Approved at target'],
      ['failed', 'Failed'],
    ] as const) {
      const { unmount } = render(<GroupResultCard {...base} result={result} resultLabel={label} />);
      const pill = screen.getByText(label).closest('[data-tone]') as HTMLElement;
      expect(pill).toHaveTextContent(label);
      const icon = pill.querySelector('svg');
      expect(icon).not.toBeNull();
      icons.add(icon!.getAttribute('class') ?? '');
      unmount();
    }
    expect(icons.size).toBe(3);
  });
});
