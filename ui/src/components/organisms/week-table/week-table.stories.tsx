import type { Meta, StoryObj } from '@storybook/react-vite';
import { X } from 'lucide-react';
import type { ComponentProps } from 'react';
import { fn } from 'storybook/test';
import type { CategoryColor } from '@/components/atoms/category-dot';
import { Icon } from '@/components/atoms/icon';
import {
  WeekTable,
  type WeekTableCell,
  type WeekTableRow,
  type WeekTableRowKind,
} from '@/components/organisms/week-table';
import { DesktopFrame } from '@/foundations/desktop-frame';

type Day = 'fut' | 'goal' | 'min' | 'miss' | 'off' | 'pend' | 'prot' | 'relapse';

const weekdays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const stateNames: Record<Day, string> = {
  fut: 'scheduled',
  goal: 'goal met',
  min: 'minimum met',
  miss: 'missed',
  off: 'not scheduled',
  pend: 'pending today',
  prot: 'protected by a shield',
  relapse: 'relapse',
};
const met = (day: Day) => day === 'goal' || day === 'min' || day === 'prot';

function cell(name: string, day: Day, weekday: string, date: number): WeekTableCell {
  const label = `${name}, ${weekday} ${date}: ${stateNames[day]}`;
  if (day === 'off') return { type: 'unscheduled', label };
  if (day === 'fut') return { type: 'scheduled', label };
  if (day === 'relapse')
    return {
      type: 'custom',
      content: (
        <span
          role="img"
          aria-label={label}
          className="inline-flex size-tap items-center justify-center rounded-full bg-danger-subtle"
        >
          <Icon icon={X} size="md" tone="danger" />
        </span>
      ),
    };
  if (day === 'pend')
    return { type: 'status', status: 'pending', label: `${name} done`, onClick: fn() };
  const status = {
    goal: 'goal-met',
    min: 'min-met',
    miss: 'missed',
    prot: 'protected',
  } as const;
  return { type: 'status', status: status[day], label };
}

type Habit = [name: string, color: CategoryColor, days: string, kind?: WeekTableRowKind];

function week(habits: Habit[], firstDate: number) {
  const rows: WeekTableRow[] = habits.map(([name, color, days, kind = 'build'], index) => {
    const states = days.split(' ') as Day[];
    return {
      id: String(index),
      name,
      color,
      kind,
      met: states.filter(met).length,
      scheduled: states.filter((day) => day !== 'off').length,
      cells: states.map((day, column) => cell(name, day, weekdays[column]!, firstDate + column)),
    };
  });
  // A day counts once it is closed or pending today; future days are left out.
  const counted = (day: Day) => day !== 'off' && day !== 'fut';
  const dayPercents = weekdays.map((_, column) => {
    const days = habits.map(([, , states]) => states.split(' ')[column] as Day).filter(counted);
    return days.length ? Math.round((days.filter(met).length / days.length) * 100) : null;
  });
  const all = habits.flatMap(([, , states]) => (states.split(' ') as Day[]).filter(counted));
  const totalPercent = all.length ? Math.round((all.filter(met).length / all.length) * 100) : null;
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
    ['Quit smoking', 'slate', 'min min min relapse min min min', 'quit'],
  ],
  2,
);

const labels = {
  counter: (done: number, scheduled: number) => `${done} of ${scheduled} met`,
  day: 'Day',
  habit: 'Habit',
  noneScheduled: 'n/a',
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

const legend = {
  goal: 'Goal met',
  minimum: 'Minimum met',
  inProgress: 'In progress',
  missed: 'Missed',
  protected: 'Protected',
  pending: 'Pending',
  scheduled: 'Scheduled',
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
    legend: { control: false },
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
  args: { legend, rows: linkedRows },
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
