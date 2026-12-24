import * as Tabs from '@radix-ui/react-tabs';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Tab } from '@/components/atoms/tab';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

function Periods({ disabledMonth = false }: { disabledMonth?: boolean }) {
  return (
    <Tabs.Root defaultValue="week">
      <Tabs.List aria-label="Period">
        <Tab value="week">Week</Tab>
        {disabledMonth ? (
          <Tab value="month" disabled disabledReason="Nothing logged this month yet">
            Month
          </Tab>
        ) : (
          <Tab value="month">Month</Tab>
        )}
        <Tab value="quarter">Quarter</Tab>
      </Tabs.List>
      <Tabs.Content value="week">This week</Tabs.Content>
      <Tabs.Content value="month">This month</Tabs.Content>
      <Tabs.Content value="quarter">This quarter</Tabs.Content>
    </Tabs.Root>
  );
}

describe('Tab', () => {
  it('is a tab named by its label that exposes whether it is selected (WCAG 1.3.1, 4.1.2)', () => {
    render(<Periods />);
    expect(screen.getByRole('tablist', { name: 'Period' })).toBeInTheDocument();
    expect(screen.getByRole('tab', { name: 'Week' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Month' })).toHaveAttribute('aria-selected', 'false');
    const panel = screen.getByRole('tabpanel', { name: 'Week' });
    expect(panel).toHaveTextContent('This week');
    expect(screen.getByRole('tab', { name: 'Week' })).toHaveAttribute('aria-controls', panel.id);
  });

  it('raises the selected tab with a border, a shadow and a semibold label, not colour alone (WCAG 1.4.1)', () => {
    render(<Periods />);
    const classes = screen.getByRole('tab', { name: 'Week' }).className;
    for (const name of [
      'data-[state=active]:border-border-control',
      'data-[state=active]:shadow-sm',
      'data-[state=active]:font-(weight:--mk-font-weight-semibold)',
    ])
      expect(classes).toContain(name);
  });

  it('keeps a 44 px hit area and a 44 px minimum width (WCAG 2.5.8)', () => {
    render(<Periods />);
    const classes = screen.getByRole('tab', { name: 'Week' }).className;
    expect(classes).toContain('min-w-tap');
    expect(classes).toContain('before:h-tap');
  });

  it('moves the selection with the arrow keys; a disabled tab takes the focus, never the selection (WCAG 2.1.1, 4.1.2)', async () => {
    render(<Periods disabledMonth />);
    const month = screen.getByRole('tab', { name: 'Month' });
    expect(month).not.toBeDisabled();
    expect(month).toHaveAttribute('aria-disabled', 'true');
    expect(month).toHaveClass('opacity-(--mk-opacity-disabled)');
    await userEvent.tab();
    expect(screen.getByRole('tab', { name: 'Week' })).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    expect(month).toHaveFocus();
    expect(month).toHaveAttribute('aria-selected', 'false');
    await userEvent.keyboard('{Enter}');
    await userEvent.click(month);
    expect(month).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('This week');
    await userEvent.keyboard('{ArrowRight}');
    const quarter = screen.getByRole('tab', { name: 'Quarter' });
    expect(quarter).toHaveFocus();
    expect(quarter).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('This quarter');
  });

  it('says why a tab is disabled in a tooltip on focus (WCAG 1.4.13)', async () => {
    render(<Periods disabledMonth />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Month' })).toHaveAccessibleDescription(
      'Nothing logged this month yet',
    );
    expect(
      await screen.findByText('Nothing logged this month yet', {
        selector: '[data-side]',
      }),
    ).toBeInTheDocument();
  });

  it('requires a reason when disabled and takes none otherwise', () => {
    void (
      (
        // @ts-expect-error A disabled tab says why.
        <Tab value="a" disabled>
          A
        </Tab>
      )
    );
    void (
      (
        // @ts-expect-error The reason belongs to a disabled tab.
        <Tab value="b" disabledReason="Why">
          B
        </Tab>
      )
    );
  });

  it('keeps the base focus outline, never removing it (WCAG 2.4.7)', () => {
    render(<Periods />);
    expect(screen.getByRole('tab', { name: 'Week' }).className).not.toContain('outline-none');
  });

  it('keeps the labels at 4.5:1 and the selected border at 3:1 on the track, in both themes (WCAG 1.4.3, 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const) {
      const c = tokens.color[mode];
      expect(contrastRatio(c['fg-muted'], c['surface-sunken'])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c.fg, c.surface)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(c['border-control'], c['surface-sunken'])).toBeGreaterThanOrEqual(3);
    }
  });
});
