import * as Tabs from '@radix-ui/react-tabs';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Tab } from '@/components/atoms/tab';

function Periods({ disabledMonth = false }: { disabledMonth?: boolean }) {
  return (
    <Tabs.Root defaultValue="week">
      <Tabs.List aria-label="Period">
        <Tab value="week">Week</Tab>
        <Tab value="month" disabled={disabledMonth}>
          Month
        </Tab>
        <Tab value="quarter">Quarter</Tab>
      </Tabs.List>
      <Tabs.Content value="week">This week</Tabs.Content>
      <Tabs.Content value="month">This month</Tabs.Content>
      <Tabs.Content value="quarter">This quarter</Tabs.Content>
    </Tabs.Root>
  );
}

describe('Tab', () => {
  it('is a tab named by its label that exposes whether it is selected', () => {
    render(<Periods />);
    expect(screen.getByRole('tablist', { name: 'Period' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Week' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Month' })).toHaveAttribute('aria-selected', 'false');
    const panel = screen.getByRole('tabpanel', { name: 'Week' });
    expect(panel).toHaveTextContent('This week');
    expect(screen.getByRole('tab', { name: 'Week' })).toHaveAttribute('aria-controls', panel.id);
  });

  it('raises the selected tab with a border, a shadow and a semibold label, not colour alone', () => {
    render(<Periods />);
    const classes = screen.getByRole('tab', { name: 'Week' }).className;
    for (const name of [
      'data-[state=active]:border-border-control',
      'data-[state=active]:shadow-sm',
      'data-[state=active]:font-(weight:--mk-font-weight-semibold)',
    ])
      expect(classes).toContain(name);
  });

  it('keeps a 44 px hit area and a 44 px minimum width', () => {
    render(<Periods />);
    const classes = screen.getByRole('tab', { name: 'Week' }).className;
    expect(classes).toContain('min-w-tap');
    expect(classes).toContain('before:h-tap');
  });

  it('moves the selection with the arrow keys and skips a disabled tab', async () => {
    render(<Periods disabledMonth />);
    const month = screen.getByRole('tab', { name: 'Month' });
    expect(month).toBeDisabled();
    expect(month.className).toContain('disabled:opacity-(--mk-opacity-disabled)');
    await userEvent.tab();
    expect(screen.getByRole('tab', { name: 'Week' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    const quarter = screen.getByRole('tab', { name: 'Quarter' });
    expect(quarter).toHaveFocus();
    expect(quarter).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('This quarter');
  });
});
