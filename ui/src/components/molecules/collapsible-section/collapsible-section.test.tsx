import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  CollapsibleSection,
  type CollapsibleSectionProps,
} from '@/components/molecules/collapsible-section';

const items = (...titles: string[]) => titles.map((title) => <li key={title}>{title}</li>);
const base: CollapsibleSectionProps = {
  title: 'Habits',
  groups: [
    {
      key: 'a',
      path: [
        { label: 'Health', href: '#health' },
        { label: 'Food', href: '#food' },
      ],
      items: items('One', 'Two', 'Three'),
    },
    {
      key: 'b',
      path: [
        { label: 'Health', href: '#health' },
        { label: 'Body', href: '#body' },
      ],
      items: items('Four', 'Five', 'Six'),
    },
  ],
  limit: 4,
  moreLabel: (hidden) => `Show ${hidden} more`,
  lessLabel: 'Show less',
};
const shown = () => screen.getAllByRole('listitem').map((row) => row.textContent);

describe('CollapsibleSection', () => {
  it('shows the first items across the groups and opens the rest in place, with the focus on its button (WCAG 2.4.3, 2.5.8, 4.1.2)', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const user = userEvent.setup();
    render(<CollapsibleSection {...base} />);
    expect(shown()).toEqual(['One', 'Two', 'Three', 'Four']);
    const more = screen.getByRole('button', { name: 'Show 2 more' });
    expect(more).toHaveAttribute('aria-expanded', 'false');
    expect(more).toHaveClass('min-h-control-md');
    expect(more).toHaveAccessibleDescription('Habits');
    await user.click(more);
    expect(shown()).toHaveLength(6);
    const less = screen.getByRole('button', { name: 'Show less' });
    expect(less).toHaveAttribute('aria-expanded', 'true');
    expect(less).toHaveFocus();
    await user.click(less);
    expect(shown()).toHaveLength(4);
  });

  it('keeps each item at its own height in two columns', () => {
    render(<CollapsibleSection {...base} columns={2} />);
    for (const list of screen.getAllByRole('list')) {
      if (list.dataset.columns) expect(list).toHaveClass('items-start');
    }
    expect(document.querySelectorAll('[data-columns="2"].items-start').length).toBeGreaterThan(0);
  });

  it('pairs the groups of one item in two columns and gives a longer one the whole width', () => {
    const groups = [
      {
        key: 'a',
        path: [
          { label: 'Health', href: '#health' },
          { label: 'Food', href: '#food' },
        ],
        items: items('One'),
      },
      {
        key: 'b',
        path: [
          { label: 'Health', href: '#health' },
          { label: 'Body', href: '#body' },
        ],
        items: items('Two'),
      },
      {
        key: 'c',
        path: [
          { label: 'Home', href: '#home' },
          { label: 'Order', href: '#order' },
        ],
        items: items('Three', 'Four'),
      },
    ];
    render(<CollapsibleSection {...base} columns={2} groups={groups} />);
    const wide = [...document.querySelectorAll('[data-part="group"]')].map((group) =>
      group.classList.contains('@tablet:col-span-2'),
    );
    expect(wide).toEqual([false, false, true]);
    // A desktop screen keeps the two columns even when the side menu leaves less than 768 px.
    expect(document.querySelector('[data-part="group"]')?.parentElement).toHaveClass(
      'lg:grid-cols-2',
    );
  });

  it('has no button when everything fits, or with no limit', () => {
    const { rerender } = render(<CollapsibleSection {...base} limit={6} />);
    expect(shown()).toHaveLength(6);
    expect(screen.queryByRole('button')).toBeNull();
    rerender(<CollapsibleSection {...base} limit={undefined} />);
    expect(shown()).toHaveLength(6);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('leaves out a group with nothing to show', () => {
    render(<CollapsibleSection {...base} limit={3} />);
    expect(screen.getByRole('heading', { level: 3, name: 'Health, Food' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Health, Body' })).toBeNull();
  });

  it('names the section, its progress and each list (WCAG 1.3.1)', () => {
    render(<CollapsibleSection {...base} progress="2 of 6" />);
    const region = screen.getByRole('region', { name: 'Habits · 2 of 6' });
    expect(within(region).getByRole('list', { name: 'Health, Food' })).toBeInTheDocument();
  });

  it('leaves the state to the product with `open`', async () => {
    const onOpenChange = vi.fn();
    render(<CollapsibleSection {...base} open={false} onOpenChange={onOpenChange} />);
    await userEvent.click(screen.getByRole('button', { name: 'Show 2 more' }));
    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(shown()).toHaveLength(4);
  });

  it('says so when there is nothing, and keeps its action', () => {
    render(
      <CollapsibleSection
        {...base}
        groups={[]}
        empty={<p>Nothing here</p>}
        action={<button type="button">Filter</button>}
      />,
    );
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Filter' })).toBeInTheDocument();
  });

  describe('with filters', () => {
    function Filtered({ action = true }: { action?: boolean }) {
      const [filters, setFilters] = useState(['Area: Health', 'Area: Work', 'Status: Met']);
      return (
        <CollapsibleSection
          {...base}
          action={action ? <button type="button">Filter</button> : undefined}
          filtersLabel="Active filters"
          filters={filters.map((label) => ({
            key: label,
            label,
            removeLabel: `Remove ${label}`,
            onRemove: () => setFilters((current) => current.filter((item) => item !== label)),
          }))}
        />
      );
    }
    const remove = (label: string) => screen.getByRole('button', { name: `Remove ${label}` });

    it('lists them by name and moves the focus on when one is removed (WCAG 2.4.3, 4.1.2)', async () => {
      const user = userEvent.setup();
      render(<Filtered />);
      const list = screen.getByRole('list', { name: 'Active filters' });
      expect(within(list).getAllByRole('listitem')).toHaveLength(3);
      await user.click(remove('Area: Health'));
      expect(within(list).queryByText('Area: Health')).not.toBeInTheDocument();
      expect(remove('Area: Work')).toHaveFocus();
      await user.click(remove('Status: Met'));
      expect(remove('Area: Work')).toHaveFocus();
      await user.keyboard('{Enter}');
      expect(screen.queryByRole('list', { name: 'Active filters' })).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Filter' })).toHaveFocus();
    });

    it('takes the focus itself when it has no action left (WCAG 2.4.3)', async () => {
      const user = userEvent.setup();
      render(<Filtered action={false} />);
      for (const label of ['Area: Health', 'Area: Work', 'Status: Met'])
        await user.click(remove(label));
      expect(screen.getByRole('region', { name: 'Habits' })).toHaveFocus();
    });
  });

  it('is a place a menu of the page can go to', () => {
    render(<CollapsibleSection {...base} id="habits" />);
    const section = screen.getByRole('region', { name: 'Habits' });
    expect(section).toHaveAttribute('id', 'habits');
    section.focus();
    expect(section).toHaveFocus();
  });
});
