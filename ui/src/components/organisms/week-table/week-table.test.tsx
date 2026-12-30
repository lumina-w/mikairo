import { render, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  WeekTable,
  type WeekTableCell,
  type WeekTableGroup,
  type WeekTableProps,
  type WeekTableRow,
} from '@/components/organisms/week-table';

function RouterLink({ to, children, ...rest }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} {...rest}>
      {children}
    </a>
  );
}

const legend = {
  goal: 'Goal met',
  minimum: 'Minimum met',
  inProgress: 'In progress',
  missed: 'Missed',
  protected: 'Protected',
  pending: 'Pending',
  scheduled: 'Scheduled',
};

const labels = {
  counter: (met: number, scheduled: number) => `${met} of ${scheduled} met`,
  day: 'Day',
  habit: 'Habit',
  noneScheduled: 'n/a',
  quit: 'Habits to quit',
  total: 'Total',
};

const unscheduled = (label: string): WeekTableCell => ({ type: 'unscheduled', label });
const shown = (label: string): WeekTableCell => ({ type: 'status', status: 'min-met', label });

function row(id: string, name: string, kind: WeekTableRow['kind'], cells?: WeekTableCell[]) {
  return {
    id,
    name,
    kind,
    color: 'teal',
    met: 5,
    scheduled: kind === 'quit' ? 7 : 5,
    cells: cells ?? Array.from({ length: 7 }, (_, day) => shown(`${name} day ${day + 1}: met`)),
  } satisfies WeekTableRow;
}

function renderTable(props: Partial<WeekTableProps> = {}) {
  return render(
    <WeekTable
      caption="Completion by habit and day"
      labels={labels}
      locale="en"
      weekOf="2026-11-11"
      today="2026-11-09"
      rows={[row('q', 'Quit smoking', 'quit'), row('r', 'Reading', 'build')]}
      dayPercents={[100, 50, null, 75, 80, 0, 100]}
      totalPercent={71}
      {...props}
    />,
  );
}

describe('WeekTable', () => {
  it('is a named table inside a focusable scroll region (WCAG 1.3.1, 2.1.1)', () => {
    renderTable();
    const table = screen.getByRole('table', { name: 'Completion by habit and day' });
    expect(table).toBeInTheDocument();
    const region = screen.getByRole('region', { name: 'Completion by habit and day' });
    expect(region).toHaveAttribute('tabindex', '0');
  });

  it('starts the columns on Monday and marks today (WCAG 4.1.2)', () => {
    renderTable();
    const headers = screen.getAllByRole('columnheader');
    expect(headers).toHaveLength(9);
    expect(headers[0]).toHaveTextContent('Habit');
    expect(headers[1]).toHaveTextContent('Monday, November 9');
    expect(headers[7]).toHaveTextContent('Sunday, November 15');
    expect(headers[8]).toHaveTextContent('Total');
    expect(headers[1]).toHaveAttribute('aria-current', 'date');
    expect(headers[2]).not.toHaveAttribute('aria-current');
  });

  it('starts the columns on Sunday when week_start_day is 6', () => {
    renderTable({ weekStartDay: 6 });
    const headers = screen.getAllByRole('columnheader');
    expect(headers[1]).toHaveTextContent('Sunday, November 8');
    expect(headers[7]).toHaveTextContent('Saturday, November 14');
  });

  it('lists the habits to build first, then the quit section with its title', () => {
    renderTable();
    const rowHeaders = screen.getAllByRole('rowheader').map((header) => header.textContent);
    expect(rowHeaders).toEqual(['Reading', 'Habits to quit', 'Quit smoking', 'Day']);
  });

  it('leaves out the quit section when there are only habits to build', () => {
    renderTable({ rows: [row('r', 'Reading', 'build')] });
    expect(screen.queryByText('Habits to quit')).not.toBeInTheDocument();
  });

  it('shows the counter and reads it with the counter label (WCAG 1.4.1)', () => {
    renderTable();
    const reading = screen.getByRole('row', { name: /^Reading/ });
    expect(within(reading).getByText('5/5')).toHaveAttribute('aria-hidden', 'true');
    expect(within(reading).getByText('5/5')).toHaveClass('text-success-text');
    expect(within(reading).getByText('5 of 5 met')).toBeInTheDocument();
    const quit = screen.getByRole('row', { name: /^Quit smoking/ });
    expect(within(quit).getByText('5/7')).toHaveClass('text-fg');
  });

  it('renders status displays, scheduled and unscheduled days and custom content (WCAG 1.4.1)', () => {
    const cells: WeekTableCell[] = [
      shown('Reading, Monday: minimum met'),
      unscheduled('Reading, Tuesday: not scheduled'),
      { type: 'custom', content: <span role="img" aria-label="Reading, Wednesday: relapse" /> },
      { type: 'scheduled', label: 'Reading, Thursday: scheduled' },
    ];
    renderTable({ rows: [row('r', 'Reading', 'build', cells)] });
    expect(screen.getByRole('img', { name: 'Reading, Monday: minimum met' })).toBeInTheDocument();
    const empty = screen.getByText('Reading, Tuesday: not scheduled').parentElement;
    expect(empty).toHaveAttribute('data-unscheduled');
    expect(empty).not.toHaveClass('border');
    const scheduled = screen.getByText('Reading, Thursday: scheduled').parentElement;
    expect(scheduled).toHaveAttribute('data-scheduled');
    expect(scheduled).toHaveClass('border-dashed', 'border-border', 'size-tap');
    expect(screen.getByRole('img', { name: 'Reading, Wednesday: relapse' })).toBeInTheDocument();
    // Missing cells still leave seven day columns.
    expect(screen.getByRole('row', { name: /^Reading/ }).querySelectorAll('td')).toHaveLength(8);
  });

  it('runs a status button from the pointer and the keyboard (WCAG 2.1.1, 4.1.2)', async () => {
    const onClick = vi.fn();
    renderTable({
      rows: [
        row('r', 'Reading', 'build', [
          { type: 'status', status: 'pending', label: 'Reading done', onClick, pressed: false },
        ]),
      ],
    });
    const button = screen.getByRole('button', { name: 'Reading done' });
    expect(button).toHaveAttribute('aria-pressed', 'false');
    await userEvent.click(button);
    button.focus();
    await userEvent.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledTimes(2);
  });

  it('keeps status buttons and unscheduled cells at 44 px (WCAG 2.5.8)', () => {
    renderTable({
      rows: [
        row('r', 'Reading', 'build', [
          { type: 'status', status: 'pending', label: 'Reading done', onClick: () => undefined },
          unscheduled('Reading, Tuesday: not scheduled'),
        ]),
      ],
    });
    expect(screen.getByRole('button', { name: 'Reading done' })).toHaveClass('size-tap');
    expect(screen.getByText('Reading, Tuesday: not scheduled').parentElement).toHaveClass(
      'size-tap',
    );
  });

  it('scrolls sideways inside its card with the habit names fixed on the left (WCAG 1.4.10)', () => {
    renderTable();
    const region = screen.getByRole('region', { name: 'Completion by habit and day' });
    // Positioned, so the sr-only texts of the cells scroll with it instead of widening the page.
    expect(region).toHaveClass('relative', 'overflow-x-auto');
    expect(screen.getByRole('rowheader', { name: /Reading/ })).toHaveClass('sticky', 'left-0');
  });

  it('widens on its own column, not the window: names, day padding and day names', () => {
    const { container } = renderTable();
    const frame = container.querySelector('[data-part="frame"]');
    expect(frame).toHaveClass('@container');
    expect(frame).toContainElement(screen.getByRole('table'));
    const name = within(screen.getByRole('rowheader', { name: /Reading/ })).getByText('Reading');
    expect(name).toHaveClass('text-xs', '@tablet:text-sm');
    expect(name.closest('.items-center')).toHaveClass(
      'max-w-24',
      '@tablet:max-w-60',
      '@desktop:max-w-80',
    );
    const day = screen.getAllByRole('columnheader')[1]!;
    expect(day).toHaveClass('px-0.5', '@tablet:px-1.5', '@desktop:px-2');
    expect(within(day).getByText('M')).toHaveClass('@tablet:hidden');
    expect(within(day).getByText('Mon')).toHaveClass('hidden', '@tablet:inline');
    expect(container.innerHTML).not.toMatch(/[\s"](sm|md|lg|xl):/);
  });

  it('formats the day shares and the week total, with the empty label for a day with none', () => {
    renderTable();
    const footer = screen.getByRole('row', { name: /^Day/ });
    const cells = within(footer)
      .getAllByRole('cell')
      .map((cell) => cell.textContent);
    expect(cells).toEqual(['100%', '50%', 'n/a', '75%', '80%', '0%', '100%', '71%']);
  });

  it('shows the empty label for a week total of null', () => {
    renderTable({ totalPercent: null, dayPercents: [] });
    const footer = screen.getByRole('row', { name: /^Day/ });
    expect(within(footer).getAllByText('n/a')).toHaveLength(8);
  });

  it('formats numbers and day names in the locale', () => {
    renderTable({ locale: 'es' });
    expect(screen.getAllByRole('columnheader')[1]).toHaveTextContent('lunes, 9 de noviembre');
    const footer = screen.getByRole('row', { name: /^Day/ });
    expect(within(footer).getAllByRole('cell')[0]).toHaveTextContent(/^100\s%$/);
  });

  it('links each habit name to its habit, named by the name, as the row header (WCAG 2.4.4)', () => {
    renderTable({
      rows: [{ ...row('r', 'Reading', 'build'), link: <RouterLink to="/habits/r" /> }],
    });
    const header = screen.getByRole('rowheader', { name: 'Reading' });
    const link = within(header).getByRole('link', { name: 'Reading' });
    expect(link).toHaveAttribute('href', '/habits/r');
    expect(link).toHaveClass('truncate', 'min-w-0');
  });

  it('reaches the habit link from the keyboard, after the scroll region (WCAG 2.1.1)', async () => {
    const user = userEvent.setup();
    renderTable({
      rows: [{ ...row('r', 'Reading', 'build'), link: <RouterLink to="/habits/r" /> }],
    });
    await user.tab();
    expect(screen.getByRole('region')).toHaveFocus();
    await user.tab();
    expect(screen.getByRole('link', { name: 'Reading' })).toHaveFocus();
  });

  it('keeps the name as plain text without a link', () => {
    renderTable();
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('Reading')).toHaveClass('truncate');
  });

  it('opens a habit from its name and a day from its header (WCAG 2.1.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    const onSelect = vi.fn();
    const onSelectDay = vi.fn();
    renderTable({
      rows: [{ ...row('r', 'Reading', 'build'), onSelect }],
      dayLabel: (date) => `See ${date}`,
      onSelectDay,
    });
    await user.click(screen.getByRole('button', { name: 'Reading' }));
    expect(onSelect).toHaveBeenCalledOnce();
    screen.getByRole('button', { name: 'See 2026-11-10' }).focus();
    await user.keyboard('{Enter}');
    expect(onSelectDay).toHaveBeenCalledWith('2026-11-10');
  });

  it('lists the legend under the grid as a list of marks (WCAG 1.3.1)', () => {
    const { container } = renderTable({ legend });
    const list = container.querySelector('[data-part="legend"]');
    expect(list?.tagName).toBe('UL');
    expect(within(list as HTMLElement).getAllByRole('listitem')).toHaveLength(7);
    expect(container.querySelector('[role="region"] [data-part="legend"]')).toBeNull();
  });

  it('names every mark of the legend in text, not by colour alone (WCAG 1.4.1)', () => {
    const { container } = renderTable({ legend });
    const list = container.querySelector('[data-part="legend"]') as HTMLElement;
    const items = within(list).getAllByRole('listitem');
    expect(items.map((item) => item.textContent)).toEqual([
      'Goal met',
      'Minimum met',
      'In progress',
      'Pending',
      'Protected',
      'Missed',
      'Scheduled',
    ]);
    for (const item of items) {
      expect(item.querySelector('[aria-hidden="true"]')).not.toBeNull();
      expect(within(item).queryByRole('img')).toBeNull();
    }
    expect(items[6]?.querySelector('[data-scheduled]')).toHaveClass('border-dashed');
  });

  const group = (key: string, label: string, name: string): WeekTableGroup => ({
    key,
    label,
    link: <RouterLink to={`/habits?area=${key}`} />,
    progress: '1 habit',
    dayPercents: [50, null, null, null, null, null, null],
    totalPercent: 40,
    subgroups: [
      {
        key: 'all',
        heading: { label: `${label} category`, href: `/habits?category=${key}` },
        rows: [{ ...row(key, name, 'build'), detail: 'Subcategory' }],
      },
    ],
  });
  const grouped = {
    rows: undefined,
    groups: [group('a', 'Health', 'Reading'), group('b', 'Work', 'Planning')],
    title: 'Habits to build',
    collapseAllLabel: 'Collapse all',
    expandAllLabel: 'Expand all',
  };

  it('opens and closes each group from the keyboard, its shares always in sight (WCAG 2.1.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    renderTable(grouped);
    expect(screen.getByRole('heading', { level: 2, name: 'Habits to build' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: /^Health/ })).toHaveTextContent(
      'Health, Health category',
    );
    expect(screen.getAllByText('Subcategory')).toHaveLength(2);
    const toggle = screen.getByRole('button', { name: 'Health' });
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    toggle.focus();
    await user.keyboard('{Enter}');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(toggle).toHaveFocus();
    expect(screen.queryByText('Reading')).toBeNull();
    expect(screen.getByText('Planning')).toBeInTheDocument();
    const line = toggle.closest('tr') as HTMLElement;
    expect(within(line).getAllByRole('cell')[0]).toHaveTextContent('50%');
    expect(within(line).getAllByRole('cell')[7]).toHaveTextContent('40%');
    expect(within(line).getByRole('link', { name: 'Health' })).toHaveAttribute(
      'href',
      '/habits?area=a',
    );
  });

  it('closes every group while any is open, opens them once all are closed, and reports the keys', async () => {
    const user = userEvent.setup();
    const onOpenChange = vi.fn();
    const { rerender } = renderTable({ ...grouped, openKeys: ['a'], onOpenChange });
    await user.click(screen.getByRole('button', { name: 'Collapse all' }));
    expect(onOpenChange).toHaveBeenLastCalledWith(['a'], false);
    rerender(
      <WeekTable
        caption="c"
        labels={labels}
        weekOf="2026-11-11"
        dayPercents={[]}
        totalPercent={null}
        {...grouped}
        openKeys={[]}
        onOpenChange={onOpenChange}
      />,
    );
    await user.click(screen.getByRole('button', { name: 'Expand all' }));
    expect(onOpenChange).toHaveBeenLastCalledWith(['a', 'b'], true);
  });

  it('heads each smaller group when there are several', () => {
    const [first] = grouped.groups;
    renderTable({
      ...grouped,
      groups: [
        {
          ...first!,
          subgroups: [
            ...first!.subgroups,
            { key: 'mind', heading: { label: 'Mind', href: '/habits?category=mind' }, rows: [row('m', 'Meditate', 'build')] },
          ],
        },
      ],
    });
    expect(screen.getByRole('heading', { level: 4, name: 'Mind' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Collapse all' })).toBeNull();
  });

  it('shows what replaces it when no habit is left, with the filters still on', () => {
    renderTable({
      ...grouped,
      groups: [],
      empty: <p>No habits found</p>,
      filtersLabel: 'Active filters',
      filters: [
        {
          key: 'f',
          label: 'Area: Home',
          removeLabel: 'Remove Area: Home',
          onRemove: () => undefined,
        },
      ],
    });
    expect(screen.queryByRole('table')).toBeNull();
    expect(screen.getByText('No habits found')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Remove Area: Home' })).toBeInTheDocument();
  });

  it('adds a line with the shares of more habits, under its own name (WCAG 1.3.1)', () => {
    renderTable({
      overall: { label: 'All habits', dayPercents: [90], totalPercent: 65 },
    });
    const line = screen.getByRole('row', { name: /^All habits/ });
    expect(within(line).getAllByRole('cell')[0]).toHaveTextContent('90%');
    expect(within(line).getAllByRole('cell')[7]).toHaveTextContent('65%');
  });

  it('explains the marks with a week that says it is an example (WCAG 1.4.1)', () => {
    renderTable({
      example: {
        note: 'Example, not your data',
        title: 'Read: minimum 10, goal 20 pages',
        days: [
          { when: 'Monday', value: '20 pages', status: 'goal-met', meaning: 'Goal met' },
          { when: 'Saturday', value: 'Still to come', meaning: 'Scheduled' },
        ],
      },
    });
    expect(screen.getByText('Example, not your data')).toBeInTheDocument();
    const list = screen.getByRole('list', { name: 'Read: minimum 10, goal 20 pages' });
    expect(
      within(list)
        .getAllByRole('listitem')
        .map((item) => item.textContent),
    ).toEqual(['Monday: 20 pages Goal met', 'Saturday: Still to come Scheduled']);
    expect(within(list).queryByRole('img')).toBeNull();
  });

  it('shows no legend unless the product passes one', () => {
    const { container } = renderTable();
    expect(container.querySelector('[data-part="legend"]')).toBeNull();
  });
});
