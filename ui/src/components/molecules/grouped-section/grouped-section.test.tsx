import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  GroupedSection,
  type GroupedSectionDetails,
  type GroupedSectionGroup,
  type GroupedSectionProps,
} from '@/components/molecules/grouped-section';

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
        { key: 'body', heading: { label: 'Body', href: '#body' }, items: items('Three') },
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
    // The matcher leaves the names of images out of a description, so its element is read instead.
    const status = document.getElementById(button('Education').getAttribute('aria-describedby')!)!;
    expect(status).toHaveTextContent('1 of 1');
    expect(screen.getAllByRole('img', { name: 'All done' })).toEqual([
      within(status).getByRole('img', { name: 'All done' }),
    ]);
  });

  it('names the section, its groups and every list, with their levels (WCAG 1.3.1)', () => {
    render(<GroupedSection {...base} />);
    const region = screen.getByRole('region', { name: 'Habits · 1 of 4' });
    expect(within(region).getByRole('heading', { level: 3, name: 'Health' })).toBeInTheDocument();
    expect(within(region).getByRole('heading', { level: 4, name: 'Food' })).toBeInTheDocument();
    expect(within(region).getByRole('list', { name: 'Health Food' })).toBeInTheDocument();
    expect(within(region).getByRole('list', { name: 'Education Self-taught' })).toBeInTheDocument();
  });

  it('puts the only subgroup on the line of its open group, its link outside the button', () => {
    const [health, education] = base.groups;
    const linked = [health!, { ...education!, href: '#education' }];
    const { rerender } = render(
      <GroupedSection {...base} groups={linked} openKeys={['education']} />,
    );
    const heading = screen.getByRole('heading', { level: 3, name: 'Education, Self-taught' });
    expect(within(heading).getAllByRole('link')).toHaveLength(2);
    const link = within(heading).getByRole('link', { name: 'Self-taught' });
    expect(link).toHaveAttribute('href', '#self');
    expect(link.closest('button')).toBeNull();
    expect(button('Education')).toHaveAttribute('aria-expanded', 'true');
    expect(screen.queryByRole('heading', { level: 4 })).toBeNull();
    // A group with no address is no trail: its subgroup keeps a heading of its own.
    rerender(<GroupedSection {...base} openKeys={['education']} />);
    expect(screen.getByRole('heading', { level: 3, name: 'Education' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 4, name: 'Self-taught' })).toBeInTheDocument();
  });

  it('leaves only the name and the progress of a closed group (WCAG 1.3.1)', () => {
    render(<GroupedSection {...base} openKeys={[]} />);
    expect(shown()).toEqual([]);
    expect(screen.getByRole('heading', { level: 3, name: 'Health' })).toBeVisible();
    expect(screen.getByRole('heading', { level: 3, name: 'Education' })).toBeVisible();
    expect(screen.queryByRole('heading', { level: 4 })).toBeNull();
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('gives the button of a group the whole line, 44 px high (WCAG 2.5.8)', () => {
    render(<GroupedSection {...base} />);
    const health = button('Health');
    expect(health).toHaveClass('after:absolute', 'after:inset-0');
    expect(health.closest('.relative')).toHaveClass('min-h-control-md');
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
    // One group is still open, so the button closes what is left.
    expect(button('Collapse all')).toHaveAccessibleDescription('Habits · 1 of 4');
    await user.click(button('Collapse all'));
    expect(shown()).toEqual([]);
    await user.click(button('Expand all'));
    expect(shown()).toHaveLength(4);
  });

  it('leaves the state to the product with `openKeys`, telling only what changes', async () => {
    const onOpenChange = vi.fn();
    render(<GroupedSection {...base} openKeys={['health']} onOpenChange={onOpenChange} />);
    await userEvent.click(button('Health'));
    expect(onOpenChange).toHaveBeenLastCalledWith(['health'], false);
    await userEvent.click(button('Collapse all'));
    expect(onOpenChange).toHaveBeenLastCalledWith(['health'], false);
    expect(shown()).toEqual(['One', 'Two', 'Three']);
  });

  it('is a place a menu of the page can go to, and so is each group', () => {
    const { container } = render(<GroupedSection {...base} id="habits" />);
    const section = container.querySelector<HTMLElement>('#habits')!;
    section.focus();
    expect(section).toHaveFocus();
    expect(section.querySelector('[data-group="health"]')).toContainElement(button('Health'));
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

  it('explains itself with an info button beside the title, outside its name', async () => {
    const info = { label: 'How this works', content: <p>Late things go first.</p> };
    const { rerender } = render(<GroupedSection {...base} info={info} />);
    expect(screen.getByRole('region', { name: 'Habits · 1 of 4' })).toBeInTheDocument();
    await userEvent.click(button('How this works'));
    expect(
      within(screen.getByRole('dialog', { name: 'How this works' })).getByText(/Late things/),
    ).toBeInTheDocument();
    rerender(<GroupedSection {...base} />);
    expect(screen.queryByRole('button', { name: 'How this works' })).toBeNull();
  });

  const quarter = (details: Partial<GroupedSectionDetails> = {}): GroupedSectionGroup => ({
    key: 'money',
    label: 'Money',
    subgroups: [
      {
        key: 'trip',
        items: [
          {
            key: 'first',
            row: <span>First quarter</span>,
            details: { label: 'Months', items: items('January', 'February'), ...details },
          },
        ],
      },
    ],
  });

  it('keeps what hangs from an item closed until its chevron opens it (WCAG 2.1.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    render(<GroupedSection {...base} groups={[quarter(), ...base.groups]} />);
    const months = button('Months');
    expect(months).toHaveAttribute('aria-expanded', 'false');
    expect(screen.getByText('January')).not.toBeVisible();
    // The button for every group leaves it as it is.
    await user.click(button('Collapse all'));
    await user.click(button('Expand all'));
    expect(screen.getByText('January')).not.toBeVisible();
    months.focus();
    await user.keyboard('{Enter}');
    expect(months).toHaveAttribute('aria-expanded', 'true');
    expect(months).toHaveFocus();
    const list = screen.getByRole('list', { name: 'Months' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(document.getElementById(months.getAttribute('aria-controls')!)).toContainElement(list);
  });

  it('leaves the state of the details to the product with `open`, and has no chevron without any', async () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <GroupedSection {...base} groups={[quarter({ open: true, onOpenChange })]} />,
    );
    expect(screen.getByText('January')).toBeVisible();
    await userEvent.click(button('Months'));
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByText('January')).toBeVisible();
    rerender(<GroupedSection {...base} groups={[quarter({ items: [] })]} />);
    expect(screen.getByText('First quarter')).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Months' })).toBeNull();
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

  describe('with groups the person orders', () => {
    const rename = {
      label: 'Rename To buy',
      placeholder: 'Section name',
      saveLabel: 'Save',
      cancelLabel: 'Cancel',
      tooShortMessage: 'Write a name.',
      counterLabel: (length: number, max: number) => `${String(length)} of ${String(max)}`,
    };
    const group = (more: Partial<GroupedSectionGroup> = {}): GroupedSectionGroup => ({
      key: 'buy',
      label: 'To buy',
      subgroups: [{ key: 'all', items: items('Strings') }],
      ...more,
    });

    it('moves a group with its handle and its menu, without opening or closing it (WCAG 2.1.1, 2.5.7)', async () => {
      const user = userEvent.setup();
      const onMove = vi.fn();
      const onSelect = vi.fn();
      render(
        <GroupedSection
          {...base}
          groups={[
            group({
              move: { label: 'Move To buy', instructions: 'Press an arrow key.', onMove },
              actionsLabel: 'Actions for To buy',
              actions: [{ value: 'down', label: 'Move down', onSelect }],
            }),
          ]}
        />,
      );
      button('Move To buy').focus();
      await user.keyboard('{ArrowDown}');
      expect(onMove).toHaveBeenCalledWith('down');
      await user.click(button('Actions for To buy'));
      await user.click(screen.getByRole('menuitem', { name: 'Move down' }));
      expect(onSelect).toHaveBeenCalledOnce();
      expect(button('To buy')).toHaveAttribute('aria-expanded', 'true');
    });

    it('says why a group cannot move now', async () => {
      const user = userEvent.setup();
      const onMove = vi.fn();
      const move = { label: 'Move To buy', instructions: 'Press an arrow key.', onMove };
      render(
        <GroupedSection
          {...base}
          groups={[group({ move: { ...move, disabledReason: 'Remove the filters to move it' } })]}
        />,
      );
      expect(button('Move To buy')).toHaveAttribute('aria-disabled', 'true');
      button('Move To buy').focus();
      await user.keyboard('{ArrowDown}');
      expect(onMove).not.toHaveBeenCalled();
    });

    it('renames a group in place of its line', async () => {
      const user = userEvent.setup();
      const onRename = vi.fn();
      const onCancel = vi.fn();
      render(
        <GroupedSection
          {...base}
          groups={[group({ renaming: { field: rename, onCancel, onRename } })]}
        />,
      );
      expect(screen.queryByRole('button', { name: 'To buy' })).toBeNull();
      const field = screen.getByRole('textbox', { name: 'Rename To buy' });
      await user.clear(field);
      await user.type(field, 'Shopping{Enter}');
      expect(onRename).toHaveBeenCalledWith('Shopping');
      expect(shown()).toEqual(['Strings']);
    });

    it('keeps an empty group that says so or takes a control', () => {
      render(
        <GroupedSection
          {...base}
          groups={[
            group({
              subgroups: [],
              empty: <p>No tasks yet</p>,
              footer: <button type="button">Add task</button>,
            }),
          ]}
        />,
      );
      expect(button('To buy')).toBeInTheDocument();
      expect(screen.getByText('No tasks yet')).toBeInTheDocument();
      expect(button('Add task')).toBeInTheDocument();
    });
  });
});
