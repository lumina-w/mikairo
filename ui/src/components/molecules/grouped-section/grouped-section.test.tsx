import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { GroupedSection, type GroupedSectionProps } from '@/components/molecules/grouped-section';

const items = (...titles: string[]) => titles.map((title) => <li key={title}>{title}</li>);
const base: GroupedSectionProps = {
  title: 'Habits',
  progress: '1 of 4',
  collapseAllLabel: 'Collapse all',
  expandAllLabel: 'Expand all',
  completeLabel: 'All done',
  groups: [
    {
      key: 'health',
      label: 'Health',
      color: 'green',
      progress: '0 of 3',
      subgroups: [
        { key: 'food', heading: { label: 'Food', href: '#food' }, items: items('One', 'Two') },
        { key: 'body', heading: { label: 'Body' }, items: items('Three') },
      ],
    },
    {
      key: 'education',
      label: 'Education',
      progress: '1 of 1',
      complete: true,
      subgroups: [
        { key: 'self', heading: { label: 'Self-taught', href: '#self' }, items: items('Four') },
      ],
    },
  ],
};
const shown = () => screen.queryAllByRole('listitem').map((row) => row.textContent);
const button = (name: string) => screen.getByRole('button', { name });

describe('GroupedSection', () => {
  it('closes and opens a group in place with a pointer or the keyboard (WCAG 2.1.1, 2.4.3, 4.1.2)', async () => {
    const user = userEvent.setup();
    render(<GroupedSection {...base} />);
    expect(shown()).toEqual(['One', 'Two', 'Three', 'Four']);
    const health = button('Health');
    expect(health).toHaveAttribute('aria-expanded', 'true');
    expect(document.getElementById(health.getAttribute('aria-controls')!)).toContainElement(
      screen.getByText('One'),
    );
    await user.click(health);
    expect(health).toHaveAttribute('aria-expanded', 'false');
    expect(shown()).toEqual(['Four']);
    expect(health).toHaveFocus();
    await user.keyboard('{Enter}');
    expect(shown()).toHaveLength(4);
    await user.keyboard(' ');
    expect(shown()).toEqual(['Four']);
  });

  it('says how far a closed group is, in words and not by the check alone (WCAG 1.4.1)', () => {
    render(<GroupedSection {...base} openKeys={[]} />);
    expect(button('Health')).toHaveAccessibleDescription('0 of 3');
    expect(button('Education')).toHaveAccessibleDescription('1 of 1 All done');
    expect(screen.getAllByRole('img', { name: 'All done' })).toHaveLength(1);
  });

  it('names the section, its groups and every list, with their levels (WCAG 1.3.1)', () => {
    render(<GroupedSection {...base} />);
    const region = screen.getByRole('region', { name: 'Habits · 1 of 4' });
    expect(within(region).getByRole('heading', { level: 3, name: 'Health' })).toBeInTheDocument();
    expect(within(region).getByRole('heading', { level: 4, name: 'Food' })).toBeInTheDocument();
    expect(within(region).getByRole('list', { name: 'Health Food' })).toBeInTheDocument();
    expect(within(region).getByRole('list', { name: 'Education Self-taught' })).toBeInTheDocument();
  });

  it('puts the only subgroup on the line of its group, its link outside the button and in reach while closed', () => {
    render(<GroupedSection {...base} openKeys={[]} />);
    const heading = screen.getByRole('heading', { level: 3, name: 'Education Self-taught' });
    const link = within(heading).getByRole('link', { name: 'Self-taught' });
    expect(link).toHaveAttribute('href', '#self');
    expect(link.closest('button')).toBeNull();
    expect(screen.queryByRole('heading', { level: 4 })).toBeNull();
  });

  it('gives the button of a group the whole line, 44 px high (WCAG 2.5.8)', () => {
    render(<GroupedSection {...base} />);
    const health = button('Health');
    expect(health).toHaveClass('after:absolute', 'after:inset-0');
    expect(health.closest('.relative')).toHaveClass('min-h-control-md');
  });

  it('hides only the items of a closed group: the names of its subgroups stay (WCAG 1.3.1)', () => {
    render(<GroupedSection {...base} openKeys={['education']} />);
    expect(shown()).toEqual(['Four']);
    expect(screen.getByRole('heading', { level: 4, name: 'Food' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Food' })).toHaveAttribute('href', '#food');
    expect(screen.getByRole('heading', { level: 4, name: 'Body' })).toBeVisible();
  });

  it('keeps the name of a group a link and opens it with its chevron (WCAG 2.1.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    const [health, ...rest] = base.groups;
    render(<GroupedSection {...base} groups={[{ ...health!, href: '#health' }, ...rest]} />);
    const link = screen.getByRole('link', { name: 'Health' });
    expect(link).toHaveAttribute('href', '#health');
    expect(link.closest('button')).toBeNull();
    expect(button('Health')).toHaveAccessibleDescription('0 of 3');
    await user.click(button('Health'));
    expect(button('Health')).toHaveAttribute('aria-expanded', 'false');
    expect(shown()).toEqual(['Four']);
  });

  it('opens or closes every group with one button', async () => {
    const user = userEvent.setup();
    render(<GroupedSection {...base} />);
    await user.click(button('Education'));
    expect(button('Expand all')).toHaveAccessibleDescription('Habits · 1 of 4');
    await user.click(button('Expand all'));
    expect(shown()).toHaveLength(4);
    await user.click(button('Collapse all'));
    expect(shown()).toEqual([]);
  });

  it('leaves the state to the product with `openKeys`, telling only what changes', async () => {
    const onOpenChange = vi.fn();
    render(<GroupedSection {...base} openKeys={['health']} onOpenChange={onOpenChange} />);
    await userEvent.click(button('Health'));
    expect(onOpenChange).toHaveBeenLastCalledWith(['health'], false);
    await userEvent.click(button('Expand all'));
    expect(onOpenChange).toHaveBeenLastCalledWith(['education'], true);
    expect(shown()).toEqual(['One', 'Two', 'Three']);
  });

  it('has no button for all the groups with only one', () => {
    render(<GroupedSection {...base} groups={base.groups.slice(0, 1)} />);
    expect(screen.queryByRole('button', { name: /all$/ })).toBeNull();
  });

  it('shows a group without a name as it is, with nothing to collapse', () => {
    render(
      <GroupedSection
        {...base}
        groups={[{ key: 'all', subgroups: [{ key: 'all', items: items('One') }] }]}
      />,
    );
    expect(screen.getByRole('list', { name: 'Habits · 1 of 4' })).toBeInTheDocument();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('leaves out a group with no items, and says so when there is nothing', () => {
    render(
      <GroupedSection
        {...base}
        groups={[{ key: 'home', label: 'Home', subgroups: [{ key: 'all', items: [] }] }]}
        empty={<p>Nothing here</p>}
        action={<button type="button">Filter</button>}
      />,
    );
    expect(screen.queryByRole('button', { name: 'Home' })).toBeNull();
    expect(screen.getByText('Nothing here')).toBeInTheDocument();
    expect(button('Filter')).toBeInTheDocument();
  });

  it('hands the focus of the last removed filter to the button that filters (WCAG 2.4.3)', async () => {
    function Filtered() {
      const [on, setOn] = useState(true);
      return (
        <GroupedSection
          {...base}
          action={<button type="button">Filter</button>}
          filtersLabel="Active filters"
          filters={
            on
              ? [
                  {
                    key: 'area-health',
                    label: 'Area: Health',
                    removeLabel: 'Remove Area: Health',
                    onRemove: () => setOn(false),
                  },
                ]
              : []
          }
        />
      );
    }
    render(<Filtered />);
    expect(screen.getByRole('list', { name: 'Active filters' })).toBeInTheDocument();
    await userEvent.click(button('Remove Area: Health'));
    expect(screen.queryByRole('list', { name: 'Active filters' })).toBeNull();
    expect(button('Filter')).toHaveFocus();
  });
});
