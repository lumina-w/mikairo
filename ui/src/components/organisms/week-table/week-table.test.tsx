import { render, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import {
  WeekTable,
  type WeekTableCell,
  WeekTableFigure,
  type WeekTableGroup,
  WeekTableMark,
  type WeekTableProps,
  type WeekTableRow,
} from '@/components/organisms/week-table';
import { contrastRatio } from '@/foundations/contrast';
import tokens from '@/tokens/tokens.json';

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
  unscheduled: 'Does not apply',
};

const labels = {
  counter: (met: number, scheduled: number) => `${met} of ${scheduled} met`,
  day: 'Day',
  habit: 'Habit',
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
      dayPercents={[100, 50, 'Nothing was due', 75, 80, 0, 100]}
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
    expect(rowHeaders).toEqual(['Day', 'Reading', 'Habits to quit', 'Quit smoking']);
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
      unscheduled('Reading, Tuesday: does not apply'),
      { type: 'custom', content: <span role="img" aria-label="Reading, Wednesday: relapse" /> },
      { type: 'scheduled', label: 'Reading, Thursday: scheduled' },
      { type: 'free', label: 'Reading, Friday: free', text: 'Free' },
    ];
    renderTable({ rows: [row('r', 'Reading', 'build', cells)] });
    expect(screen.getByRole('img', { name: 'Reading, Monday: minimum met' })).toBeInTheDocument();
    const empty = screen.getByText('Reading, Tuesday: does not apply').parentElement;
    expect(empty).toHaveAttribute('data-unscheduled');
    expect(empty).not.toHaveClass('border');
    expect(empty?.querySelector('svg')).not.toBeNull();
    const scheduled = screen.getByText('Reading, Thursday: scheduled').parentElement;
    expect(scheduled).toHaveAttribute('data-scheduled');
    expect(scheduled).toHaveClass(
      'border-(length:--mk-border-width-strong)',
      'border-dashed',
      'border-fg-subtle',
      'size-tap',
    );
    expect(scheduled?.className).not.toMatch(/\bbg-/);
    expect(screen.getByRole('img', { name: 'Reading, Wednesday: relapse' })).toBeInTheDocument();
    expect(screen.getByText('Free')).toHaveAttribute('aria-hidden', 'true');
    expect(screen.getByText('Reading, Friday: free')).toBeInTheDocument();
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

  it('draws the dash and the free word in one soft circle, at 4.5:1 in both themes (WCAG 1.4.3, 1.4.11)', () => {
    const { container } = render(
      <>
        <WeekTableMark type="unscheduled" label="Does not apply" />
        <WeekTableMark type="free" label="Free day" text="Free" />
        <WeekTableMark type="unscheduled" label="Does not apply" size="sm" />
        <WeekTableMark type="free" label="Free day" text="Free" size="sm" />
      </>,
    );
    const marks = [...container.children];
    for (const mark of marks) expect(mark).toHaveClass('rounded-full', 'bg-track');
    // The word needs the 44 px circle, also in the small size.
    expect(marks.map((mark) => mark.classList.contains('size-tap'))).toEqual([
      true,
      true,
      false,
      true,
    ]);
    for (const mode of ['light', 'dark'] as const) {
      const c = tokens.color[mode];
      expect(contrastRatio(c['fg-muted'], c.track)).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps status buttons and unscheduled cells at 44 px (WCAG 2.5.8)', () => {
    renderTable({
      rows: [
        row('r', 'Reading', 'build', [
          { type: 'status', status: 'pending', label: 'Reading done', onClick: () => undefined },
          unscheduled('Reading, Tuesday: does not apply'),
        ]),
      ],
    });
    expect(screen.getByRole('button', { name: 'Reading done' })).toHaveClass('size-tap');
    expect(screen.getByText('Reading, Tuesday: does not apply').parentElement).toHaveClass(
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

  it('formats the day shares and the week total, and reads why a day has none', () => {
    renderTable();
    const total = screen.getByRole('row', { name: /^Day/ });
    const cells = within(total)
      .getAllByRole('cell')
      .map((cell) => cell.textContent);
    expect(cells).toEqual(['100%', '50%', 'Nothing was due', '75%', '80%', '0%', '100%', '71%']);
  });

  it('leaves blank what has no share, and says why to a screen reader (WCAG 1.1.1)', () => {
    const shareInfo = vi.fn<NonNullable<WeekTableProps['shareInfo']>>();
    renderTable({ totalPercent: 'No results yet', dayPercents: ['Nothing was due'], shareInfo });
    const cells = within(screen.getByRole('row', { name: /^Day/ })).getAllByRole('cell');
    expect(within(cells[0]!).getByText('Nothing was due')).toHaveClass('sr-only');
    expect(within(cells[7]!).getByText('No results yet')).toHaveClass('sr-only');
    for (const cell of cells) expect(cell.querySelector('button, svg, [data-level]')).toBeNull();
    expect(shareInfo).not.toHaveBeenCalled();
  });

  it('opens with the shares of the days as a heat map, each with its figure (WCAG 1.4.1)', () => {
    renderTable({ dayPercents: [0, 49, 74, 89, 90, 'Not here yet'] });
    const [, total] = screen.getAllByRole('row');
    expect(total).toBe(screen.getByRole('row', { name: /^Day/ }));
    const levels = within(total!)
      .getAllByRole('cell')
      .map((cell) => cell.querySelector('[data-level]')?.getAttribute('data-level'));
    // The total of the week paints its level too: 71 % is the second one.
    expect(levels).toEqual(['0', '1', '2', '3', '4', undefined, undefined, '2']);
    expect(within(total!).getByText('74%')).toHaveClass('bg-heatmap-2', 'text-on-heatmap-2');
  });

  it('keeps every share at 4.5:1 on its level, in light and dark (WCAG 1.4.3)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const level of [0, 1, 2, 3, 4] as const)
        expect(
          contrastRatio(
            tokens.color[mode][`on-heatmap-${level}`],
            tokens.color[mode][`heatmap-${level}`],
          ),
          `level ${level} in ${mode}`,
        ).toBeGreaterThanOrEqual(4.5);
  });

  it('formats numbers and day names in the locale', () => {
    renderTable({ locale: 'es' });
    expect(screen.getAllByRole('columnheader')[1]).toHaveTextContent('lunes, 9 de noviembre');
    const total = screen.getByRole('row', { name: /^Day/ });
    expect(within(total).getAllByRole('cell')[0]).toHaveTextContent(/^100\s%$/);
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
    expect(within(list as HTMLElement).getAllByRole('listitem')).toHaveLength(8);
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
      'Does not apply',
    ]);
    for (const item of items) {
      expect(item.querySelector('[aria-hidden="true"]')).not.toBeNull();
      expect(within(item).queryByRole('img')).toBeNull();
    }
    expect(items[6]?.querySelector('[data-scheduled]')).toHaveClass('border-dashed');
    expect(items[7]?.querySelector('[data-unscheduled] svg')).not.toBeNull();
  });

  const group = (key: string, label: string, name: string): WeekTableGroup => ({
    key,
    label,
    link: <RouterLink to={`/habits?area=${key}`} />,
    progress: '1 habit',
    dayPercents: [50],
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
        totalPercent="No results yet"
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
            {
              key: 'mind',
              heading: { label: 'Mind', href: '/habits?category=mind' },
              rows: [row('m', 'Meditate', 'build')],
            },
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

  it('paints the total of each line of shares, never the counter of a habit nor a blank', () => {
    renderTable({
      rows: undefined,
      overall: { label: 'All habits', dayPercents: [90], totalPercent: 'No results yet' },
      groups: [
        {
          key: 'health',
          label: 'Health',
          dayPercents: [100],
          totalPercent: 0,
          subgroups: [{ key: 'body', rows: [row('r', 'Reading', 'build')] }],
        },
      ],
    });
    const totalOf = (name: RegExp) =>
      within(screen.getByRole('row', { name })).getAllByRole('cell').at(-1)!;
    expect(totalOf(/^Health/).querySelector('[data-level="0"]')).toHaveTextContent('0%');
    expect(totalOf(/^All habits/).querySelector('[data-level]')).toBeNull();
    expect(totalOf(/^Reading/).querySelector('[data-level]')).toBeNull();
  });

  it('shows a share on its level beside the words that explain it (WCAG 1.4.1)', () => {
    render(<WeekTableFigure locale="en" value={75} />);
    expect(screen.getByText('75%')).toHaveAttribute('data-level', '3');
  });

  it('draws the mark of a day with no status in the small size too, with its name', () => {
    render(<WeekTableMark size="sm" type="scheduled" label="Scheduled" />);
    expect(screen.getByText('Scheduled').parentElement).toHaveClass('size-6');
  });

  it('keeps the ring of a day to come and the tree line at 3:1, in both themes (WCAG 1.4.11)', () => {
    for (const mode of ['light', 'dark'] as const)
      for (const role of ['fg-subtle', 'border-control'] as const)
        expect(
          contrastRatio(tokens.color[mode][role], tokens.color[mode].surface),
          `${role} on surface in ${mode}`,
        ).toBeGreaterThanOrEqual(3);
  });

  it('adds the day over the limit to the legend with its own mark (WCAG 1.4.1)', () => {
    const { container } = renderTable({ legend: { ...legend, overLimit: 'Over the limit' } });
    const item = (name: string) =>
      [...container.querySelectorAll('[data-part="legend"] li')].find(
        (li) => li.textContent === name,
      );
    expect(item('Over the limit')?.querySelector('svg')).toHaveClass('lucide-ban');
    expect(item('Missed')?.querySelector('svg')).toHaveClass('lucide-x');
  });

  it('adds the free day to the legend with the word of the cells as its mark (WCAG 1.4.1)', () => {
    const { container } = renderTable({
      legend: { ...legend, free: 'Nothing due that day', freeMark: 'Free' },
    });
    const list = container.querySelector('[data-part="legend"]') as HTMLElement;
    const item = within(list).getByText('Nothing due that day').closest('li')!;
    expect(within(list).getAllByRole('listitem')).toHaveLength(9);
    expect(item.querySelector('[data-free]')).toHaveTextContent('Free');
    expect(item.querySelector('[data-free]')?.closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it('says under the title what the table shows', () => {
    renderTable({ title: 'Habits to build', description: 'What you want to do, day by day.' });
    expect(
      screen.getByRole('heading', { name: 'Habits to build' }).nextElementSibling,
    ).toHaveTextContent('What you want to do, day by day.');
  });

  it('puts the note under the table, before the legend', () => {
    const { container } = renderTable({ legend, note: '2 habits are not shown' });
    const note = screen.getByText('2 habits are not shown');
    expect(screen.getByRole('region')).not.toContainElement(note);
    expect(note.nextElementSibling).toBe(container.querySelector('[data-part="legend"]'));
  });

  it('names a share, describes it with its hint and opens its detail (WCAG 2.1.1, 4.1.2)', async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();
    renderTable({
      dayPercents: [0],
      shareInfo: ({ date }) =>
        date === '2026-11-09'
          ? { label: 'Day, Monday 9', hint: 'Nothing logged yet', onClick }
          : undefined,
    });
    const share = screen.getByRole('button', { name: 'Day, Monday 9, 0%' });
    expect(share).toHaveAttribute('data-level', '0');
    expect(share).toHaveAccessibleDescription('Nothing logged yet');
    share.focus();
    await user.keyboard('{Enter}');
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('keeps the fill and the height of a share with its detail, with a 44 px target (WCAG 2.5.8)', () => {
    renderTable({
      dayPercents: [67],
      shareInfo: ({ date }) =>
        date ? { label: 'Day', hint: 'Hint', onClick: vi.fn() } : undefined,
    });
    expect(screen.getByRole('button', { name: 'Day, 67%' })).toHaveClass(
      'h-8',
      'min-w-tap',
      'bg-heatmap-2',
      'before:-inset-y-1.5',
    );
  });

  it('asks for the detail of every share, saying which it is, never of a blank one', () => {
    const shareInfo = vi.fn<NonNullable<WeekTableProps['shareInfo']>>(() => ({
      label: 'Detail',
      hint: 'Text',
      onClick: vi.fn(),
    }));
    renderTable({
      ...grouped,
      groups: [grouped.groups[0]!],
      dayPercents: [40, 'Not here yet'],
      totalPercent: 71,
      overall: { label: 'All habits', dayPercents: [90], totalPercent: 90 },
      shareInfo,
    });
    const asked = shareInfo.mock.calls.map(([share]) => share);
    expect(asked.slice(0, 4)).toEqual([
      { date: '2026-11-09' },
      {},
      { date: '2026-11-09', overall: true },
      { overall: true },
    ]);
    expect(asked).toContainEqual({ date: '2026-11-09', group: 'a' });
    expect(asked.at(-1)).toEqual({ group: 'a' });
    expect(asked.some(({ date }) => date === '2026-11-10')).toBe(false);
    expect(screen.getByRole('button', { name: 'Detail, 71%' })).toBeInTheDocument();
  });

  it('hangs the headings and rows of a group from one line, and leaves other rows as they are', () => {
    const [first] = grouped.groups;
    const { container, unmount } = renderTable({
      ...grouped,
      groups: [
        {
          ...first!,
          subgroups: [
            ...first!.subgroups,
            {
              key: 'mind',
              heading: { label: 'Mind', href: '/habits?category=mind' },
              rows: [row('m', 'Meditate', 'build')],
            },
          ],
        },
      ],
    });
    const parts = [...container.querySelectorAll('[data-tree]')];
    // Two headings and two rows, each with its stretch of the line, fixed on the left.
    expect(parts).toHaveLength(4);
    for (const part of parts)
      expect(part).toHaveClass('sticky', 'left-0', 'before:inset-y-0', 'before:border-s');
    // The column keeps its width: the line takes its room from inside it.
    expect(screen.getByRole('rowheader', { name: /^Meditate/ }).firstElementChild).toHaveClass(
      'w-24',
      'ps-3.5',
    );
    expect(screen.getByText('Meditate')).toHaveClass('line-clamp-2');
    unmount();
    expect(renderTable().container.querySelector('[data-tree]')).toBeNull();
  });

  it('shows no legend unless the product passes one', () => {
    const { container } = renderTable();
    expect(container.querySelector('[data-part="legend"]')).toBeNull();
  });

  it('explains the shares from an info button in its corner (WCAG 4.1.2)', async () => {
    const user = userEvent.setup();
    renderTable({ info: { label: 'How it is worked out', content: '3 times count over 3' } });
    const button = screen.getByRole('button', { name: 'How it is worked out' });
    expect(button).toHaveAttribute('aria-expanded', 'false');
    await user.click(button);
    const panel = screen.getByRole('dialog', { name: 'How it is worked out' });
    expect(panel).toHaveTextContent('3 times count over 3');
  });

  describe('with weeks as groups', () => {
    const weekDates = (from: number) =>
      Array.from({ length: 7 }, (_, index) =>
        from + index > 0 ? `2026-11-${String(from + index).padStart(2, '0')}` : undefined,
      );
    const weekGroup = (key: string, from: number): WeekTableGroup => ({
      key,
      label: `Week ${key}`,
      days: weekDates(from),
      dayPercents: weekDates(from).map((date) =>
        date === undefined ? undefined : date > '2026-11-08' ? 'Not here yet' : 50,
      ),
      totalPercent: 60,
      subgroups: [
        {
          key: 'linked',
          label: 'With a calendar',
          rows: [
            {
              ...row(`r${key}`, `Reading ${key}`, 'build'),
              cells: weekDates(from).map((date) =>
                date ? shown(`Reading, ${date}: met`) : undefined,
              ),
            },
          ],
        },
      ],
    });
    const weeks: Partial<WeekTableProps> = {
      rows: undefined,
      groups: [weekGroup('44', -5), weekGroup('45', 2), weekGroup('46', 9)],
      openKeys: ['44'],
      dayPercents: [],
      labels: { ...labels, day: 'Month total' },
      dayLabel: (date) => `See ${date}`,
    };
    const line = (name: RegExp) => screen.getByRole('row', { name });

    it('names the weekdays alone in the header and keeps the total of them all (WCAG 1.3.1)', () => {
      renderTable({ ...weeks, onSelectDay: vi.fn() });
      const headers = screen.getAllByRole('columnheader');
      expect(headers[1]).toHaveTextContent(/Monday$/);
      expect(headers[1]).not.toHaveTextContent('9');
      expect(headers[1]).not.toHaveAttribute('aria-current');
      expect(within(headers[1]!).queryByRole('button')).toBeNull();
      const total = within(line(/^Month total/)).getAllByRole('cell');
      expect(total.slice(0, 7).every((cell) => cell.textContent === '')).toBe(true);
      expect(total[7]).toHaveTextContent('71%');
    });

    it('opens a day from its number and share, one button (WCAG 2.1.1, 4.1.2)', async () => {
      const user = userEvent.setup();
      const onSelectDay = vi.fn();
      renderTable({ ...weeks, onSelectDay });
      const day = screen.getByRole('button', { name: 'See 2026-11-02, 50%' });
      expect(within(day).getByText('2')).toHaveAttribute('aria-hidden', 'true');
      expect(within(day).getByText('50%')).toHaveAttribute('data-level', '2');
      expect(day).toHaveClass('min-w-tap');
      day.focus();
      await user.keyboard('{Enter}');
      expect(onSelectDay).toHaveBeenCalledWith('2026-11-02');
    });

    it('marks today and reads why a day has no share, still a button (WCAG 1.1.1)', () => {
      renderTable({ ...weeks, onSelectDay: vi.fn() });
      const today = screen.getByRole('button', { name: 'See 2026-11-09, Not here yet' });
      expect(today).toHaveAttribute('aria-current', 'date');
      expect(today.querySelector('[data-level]')).toBeNull();
    });

    it('leaves empty the days a week does not have, in its line and its rows', () => {
      renderTable({ ...weeks, onSelectDay: vi.fn() });
      for (const name of [/^Week 44/, /^Reading 44/]) {
        const cells = within(line(name)).getAllByRole('cell');
        expect(cells).toHaveLength(8);
        expect(cells.slice(0, 6).every((cell) => cell.textContent === '')).toBe(true);
        expect(cells[6]!.querySelector('button, [role="img"]')).not.toBeNull();
      }
      expect(screen.queryByText('Reading 45')).toBeNull();
    });

    it('keeps a week with no habit, as its days still open', () => {
      renderTable({
        ...weeks,
        groups: [weekGroup('44', -5), { ...weekGroup('45', 2), subgroups: [] }],
        onSelectDay: vi.fn(),
      });
      expect(line(/^Week 45/)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'See 2026-11-02, 50%' })).toBeInTheDocument();
    });

    it('asks for the hint of a day and the detail of a total', async () => {
      const user = userEvent.setup();
      const onClick = vi.fn();
      const onSelectDay = vi.fn();
      renderTable({
        ...weeks,
        onSelectDay,
        shareInfo: ({ date, group }) => ({
          label: `Week ${group}`,
          hint: date ? '1 of 2 met.' : 'So far',
          onClick,
        }),
      });
      const day = screen.getByRole('button', { name: 'See 2026-11-02, 50%' });
      expect(day).toHaveAccessibleDescription('1 of 2 met.');
      await user.click(day);
      expect(onSelectDay).toHaveBeenCalledOnce();
      expect(onClick).not.toHaveBeenCalled();
      await user.click(screen.getByRole('button', { name: 'Week 45, 60%' }));
      expect(onClick).toHaveBeenCalledOnce();
    });

    it('shows the days as text when they open nothing, and heads rows with no address in text', () => {
      renderTable(weeks);
      expect(screen.queryByRole('button', { name: /^See/ })).toBeNull();
      expect(screen.getByText('See 2026-11-02, 50%')).toHaveClass('sr-only');
      expect(
        screen.getByRole('heading', { level: 4, name: 'With a calendar' }),
      ).toBeInTheDocument();
    });
  });
});
