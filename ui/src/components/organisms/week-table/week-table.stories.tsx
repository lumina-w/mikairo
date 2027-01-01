import type { Meta, StoryObj } from '@storybook/react-vite';
import { SlidersHorizontal } from 'lucide-react';
import type { ComponentProps } from 'react';
import { fn } from 'storybook/test';
import type { CategoryColor } from '@/components/atoms/category-dot';
import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import {
  WeekTable,
  type WeekTableCell,
  type WeekTableGroup,
  type WeekTableProps,
  type WeekTableRow,
  type WeekTableRowKind,
} from '@/components/organisms/week-table';
import { DesktopFrame } from '@/foundations/desktop-frame';

type Day = 'free' | 'fut' | 'goal' | 'min' | 'miss' | 'off' | 'pend' | 'prot' | 'relapse';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const stateNames: Record<Day, string> = {
  fut: 'scheduled',
  goal: 'goal met',
  min: 'minimum met',
  miss: 'missed',
  free: 'free',
  off: 'does not apply',
  pend: 'pending today',
  prot: 'protected by a shield',
  relapse: 'relapse',
};
const met = (day: Day) => day === 'goal' || day === 'min' || day === 'prot';

function cell(name: string, day: Day, weekday: string, date: number): WeekTableCell {
  const label = `${name}, ${weekday} ${date}: ${stateNames[day]}`;
  if (day === 'off') return { type: 'unscheduled', label };
  if (day === 'free') return { type: 'free', label, text: 'Free' };
  if (day === 'fut') return { type: 'scheduled', label };
  if (day === 'pend')
    return { type: 'status', status: 'pending', label: `${name} done`, onClick: fn() };
  const status = {
    goal: 'goal-met',
    min: 'min-met',
    miss: 'missed',
    relapse: 'over-limit',
    prot: 'protected',
  } as const;
  return { type: 'status', status: status[day], label };
}

type Habit = [
  name: string,
  color: CategoryColor,
  days: string,
  kind?: WeekTableRowKind,
  /** The times a week it asks for, when it has no days of its own. */
  times?: number,
];

function week(habits: Habit[], firstDate: number) {
  const rows: WeekTableRow[] = habits.map(([name, color, days, kind = 'build', times], index) => {
    const states = days.split(' ') as Day[];
    return {
      id: String(index),
      name,
      color,
      kind,
      met: states.filter(met).length,
      scheduled: times ?? states.filter((day) => day !== 'off').length,
      cells: states.map((day, column) => cell(name, day, weekdays[column]!, firstDate + column)),
    };
  });
  // A day counts once it is closed or pending today; future days are left out.
  const counted = (day: Day) => day !== 'off' && day !== 'fut' && day !== 'free';
  const dayPercents = weekdays.map((_, column) => {
    // The times of a habit with no days of its own are in no day's share.
    const every = habits
      .filter(([, , , , times]) => !times)
      .map(([, , states]) => states.split(' ')[column] as Day);
    const days = every.filter(counted);
    if (!days.length) return 'Nothing was due';
    return Math.round((days.filter(met).length / days.length) * 100);
  });
  // The times count in the total of the week, here one that is over.
  const all = habits.map(([, , states, , times]) => {
    const days = (states.split(' ') as Day[]).filter(counted);
    return { met: days.filter(met).length, closed: times ?? days.length };
  });
  const closed = all.reduce((sum, line) => sum + line.closed, 0);
  const done = all.reduce((sum, line) => sum + line.met, 0);
  const totalPercent = closed ? Math.round((done / closed) * 100) : 'No results yet';
  return { rows, dayPercents, totalPercent };
}

const current = week(
  [
    ['Deep work', 'blue', 'pend fut fut fut fut off off'],
    ['Water', 'cyan', 'pend fut fut fut fut fut fut'],
    ['Self-study', 'violet', 'pend fut fut fut fut off off'],
    ['Stretching', 'teal', 'min fut fut fut fut fut fut'],
    ['Workout', 'orange', 'min off fut off fut off off'],
    ['Reading', 'amber', 'goal fut fut fut fut fut fut'],
    ['Quit smoking', 'slate', 'pend fut fut fut fut fut fut', 'quit'],
  ],
  9,
);

const past = week(
  [
    ['Deep work', 'blue', 'goal min min miss min off off'],
    ['Water', 'cyan', 'min goal min prot min goal min'],
    ['Self-study', 'violet', 'min miss min min miss off off'],
    ['Stretching', 'teal', 'min min miss min goal min miss'],
    ['Workout', 'orange', 'goal off min off miss off off'],
    ['Reading', 'amber', 'goal goal goal miss goal goal goal'],
    ['Running', 'green', 'min free free goal free free free', 'build', 3],
    ['Quit smoking', 'slate', 'min min min relapse min min min', 'quit'],
  ],
  2,
);

const labels = {
  counter: (done: number, scheduled: number) => `${done} of ${scheduled} met`,
  day: 'Day',
  habit: 'Habit',
  quit: 'Habits to quit',
  total: 'Total',
};

/** Stands in for the product's router link: it takes `to` and renders an anchor. */
function RouterLink({ to, children, ...rest }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} {...rest}>
      {children}
    </a>
  );
}

/** Each name as a link to its habit, through the product's router link. */
const linkedRows = current.rows.map((row) => ({
  ...row,
  link: <RouterLink to={`/habits/${row.id}`} />,
}));

const info = {
  label: 'How the week is worked out',
  content: (
    <Text as="p" variant="bodySm">
      A habit of 3 times a week counts over 3, not over 7 days.
    </Text>
  ),
};

const legend = {
  goal: 'Goal met',
  minimum: 'Minimum met',
  inProgress: 'In progress',
  missed: 'Missed',
  overLimit: 'Over the limit',
  protected: 'Protected',
  pending: 'Pending',
  scheduled: 'Scheduled',
  free: 'Free: it counts by times, not by days',
  freeMark: 'Free',
  unscheduled: 'Does not apply',
};

const shares = (values: number[], totalPercent: number) => ({
  dayPercents: weekdays.map((_, index) => values[index] ?? 'Not here yet'),
  totalPercent,
});
const areaLink = (area: string) => <RouterLink to={`/habits?area=${area}`} />;
const [deepWork, water, selfStudy, stretching, workout, reading] = linkedRows;

const groups: WeekTableGroup[] = [
  {
    key: 'health',
    label: 'Health',
    link: areaLink('health'),
    progress: '3 habits',
    ...shares([67], 67),
    subgroups: [
      {
        key: 'exercise',
        heading: { label: 'Exercise', link: areaLink('health&category=exercise') },
        rows: [
          { ...workout!, detail: 'Strength' },
          { ...stretching!, detail: 'Mobility' },
        ],
      },
      {
        key: 'food',
        heading: { label: 'Food', link: areaLink('health&category=food') },
        rows: [{ ...water!, detail: 'Hydration' }],
      },
    ],
  },
  {
    key: 'education',
    label: 'Education',
    link: areaLink('education'),
    progress: '2 habits',
    ...shares([50], 50),
    subgroups: [
      {
        key: 'study',
        heading: { label: 'Study', link: areaLink('education&category=study') },
        rows: [
          { ...reading!, detail: 'Books' },
          { ...selfStudy!, detail: 'Courses' },
        ],
      },
    ],
  },
  {
    key: 'work',
    label: 'Work',
    link: areaLink('work'),
    progress: '1 habit',
    ...shares([0], 0),
    subgroups: [{ key: 'focus', rows: [deepWork!] }],
  },
];

const grouped = {
  rows: undefined,
  groups,
  title: 'Habits to build',
  description: 'What you want to do, day by day.',
  action: (
    <Button size="sm" variant="secondary" icon={SlidersHorizontal}>
      Filter and organize
    </Button>
  ),
  collapseAllLabel: 'Collapse all',
  expandAllLabel: 'Expand all',
  labels: { ...labels, day: 'To build' },
  overall: { label: 'All habits', ...shares([43], 43) },
  ...shares([50], 50),
};

/** The detail of a share, as the product words it from its own numbers. */
const shareInfo: WeekTableProps['shareInfo'] = ({ date, group, overall }) => {
  // Only the first group: a tooltip per share of every group makes the page of the docs slow.
  if (group && group !== groups[0]?.key) return undefined;
  const line = groups.find(({ key }) => key === group)?.label ?? (overall ? 'All habits' : 'Day');
  const day = date ? weekdays[(new Date(date).getUTCDay() + 6) % 7] : 'the week';
  return {
    label: `${line}, ${day}`,
    hint: date === '2026-11-09' ? '1 of 2 met.' : 'No logs yet: not the final result.',
    onClick: fn(),
  };
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/WeekTable',
  component: WeekTable,
  tags: ['beta'],
  args: {
    caption: 'Completion by habit and day, week 46',
    labels,
    locale: 'en',
    weekOf: '2026-11-09',
    today: '2026-11-09',
    weekStartDay: 0,
    ...current,
  },
  argTypes: {
    labels: { control: false },
    rows: { control: false },
    info: { control: false },
    legend: { control: false },
    note: { control: false },
    shareInfo: { control: false },
    groups: { control: false },
    overall: { control: false },
    action: { control: false },
    empty: { control: false },
    filters: { control: false },
  },
} satisfies Meta<typeof WeekTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const PastWeek: Story = {
  tags: ['!dev'],
  args: {
    caption: 'Completion by habit and day, week 45',
    weekOf: '2026-11-02',
    ...past,
  },
};

export const BuildOnly: Story = {
  tags: ['!dev'],
  args: {
    ...week(
      [
        ['Deep work', 'blue', 'goal min min miss min off off'],
        ['Reading', 'amber', 'goal goal goal miss goal goal goal'],
      ],
      2,
    ),
    caption: 'Completion by habit and day, week 45',
    weekOf: '2026-11-02',
  },
};

/** The narrowest phone: the table scrolls sideways and the habit names stay in place. */
export const Narrow: Story = {
  tags: ['!dev'],
  decorators: [
    (Story) => (
      <div className="w-full max-w-80">
        <Story />
      </div>
    ),
  ],
};

export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button[aria-label="Deep work done"]'] } },
};

export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button[aria-label="Deep work done"]'] } },
};

export const LinkedNames: Story = { tags: ['!dev'], args: { rows: linkedRows } };

export const LinkFocus: Story = {
  tags: ['!dev'],
  args: { rows: linkedRows },
  parameters: { pseudo: { focusVisible: ['a[href="/habits/0"]'] } },
};

export const WithLegend: Story = { tags: ['!dev'], args: { legend } };

export const WithInfo: Story = { tags: ['!dev'], args: { info } };

export const WithShareDetail: Story = { tags: ['!dev'], args: { ...grouped, shareInfo } };

export const ShareFocus: Story = {
  tags: ['!dev'],
  args: { ...grouped, shareInfo },
  parameters: { pseudo: { focusVisible: ['tbody[data-part="shares"] button[data-level]'] } },
};

export const WithNote: Story = {
  tags: ['!dev'],
  args: { note: '2 habits have nothing this week, so they are not shown.' },
};

export const Grouped: Story = { tags: ['!dev'], args: grouped };

export const GroupsClosed: Story = { tags: ['!dev'], args: { ...grouped, openKeys: [] } };

/** November 2026: its first week has one day of it, and week 46 is the one open. */
const monthWeeks: WeekTableGroup[] = [
  { number: 44, range: 'Oct 26 to Nov 1', first: -5, shares: [100], total: 100 },
  { number: 45, range: 'Nov 2 to 8', first: 2, shares: [67, 100, 33, 67, 100, 50, 100], total: 74 },
  { number: 46, range: 'Nov 9 to 15', first: 9, shares: [], total: 50 },
].map(({ number, range, first, shares: values, total }) => {
  const dates = weekdays.map((_, index) =>
    first + index > 0 ? `2026-11-${String(first + index).padStart(2, '0')}` : undefined,
  );
  const own = (row: WeekTableRow) => ({
    ...row,
    cells: row.cells.map((item, index) => (dates[index] ? item : undefined)),
  });
  return {
    key: String(number),
    label: `Week ${number} · ${range}`,
    progress: dates.includes(undefined) ? '3 habits · Only the days of November' : '3 habits',
    days: dates,
    dayPercents: dates.map((date, index) =>
      date ? (values[first > 0 ? index : 0] ?? 'Not here yet') : undefined,
    ),
    totalPercent: total,
    subgroups: [
      {
        key: 'health',
        heading: { label: 'Health', link: areaLink('health') },
        rows: [own(workout!), own(water!)],
      },
      {
        key: 'education',
        heading: { label: 'Education', link: areaLink('education') },
        rows: [own(reading!)],
      },
    ],
  };
});

const month = {
  ...grouped,
  overall: undefined,
  caption: 'Completion by week, November 2026',
  labels: { ...labels, day: 'Month total' },
  groups: monthWeeks,
  openKeys: ['46'],
  dayPercents: [],
  totalPercent: 72,
  dayLabel: (date: string) => `See ${date}`,
  onSelectDay: fn(),
};

export const Weeks: Story = { tags: ['!dev'], args: month };

export const NarrowWeeks: Story = {
  tags: ['!dev'],
  args: month,
  decorators: Narrow.decorators,
};

export const FilteredEmpty: Story = {
  tags: ['!dev'],
  args: {
    ...grouped,
    groups: [],
    filtersLabel: 'Active filters',
    filters: [
      { key: 'home', label: 'Area: Home', removeLabel: 'Remove Area: Home', onRemove: fn() },
    ],
    empty: (
      <Text variant="bodySm" tone="muted">
        No habit matches the filters.
      </Text>
    ),
  },
};

export const GroupFocus: Story = {
  tags: ['!dev'],
  args: grouped,
  parameters: { pseudo: { focusVisible: ['tbody button[aria-expanded]'] } },
};

export const NarrowGrouped: Story = {
  tags: ['!dev'],
  args: { ...grouped, shareInfo },
  decorators: Narrow.decorators,
};

/** The legend wraps on a phone; the grid still scrolls sideways above it. */
export const NarrowWithLegend: Story = {
  tags: ['!dev'],
  args: { legend, rows: linkedRows },
  decorators: Narrow.decorators,
};

/** A tablet-wide column: the whole week fits, with short day names and names up to 240 px. */
export const Tablet: Story = {
  tags: ['!dev'],
  args: { legend, rows: linkedRows },
  decorators: [
    (Story) => (
      <div className="w-full max-w-208">
        <Story />
      </div>
    ),
  ],
};

/** The content column of the shared 1280 px screen: names up to 320 px, more room per day. */
export const Desktop: Story = {
  tags: ['!dev'],
  args: grouped,
  decorators: [
    (Story) => (
      <DesktopFrame height="auto">
        <div className="p-8">
          <Story />
        </div>
      </DesktopFrame>
    ),
  ],
};
