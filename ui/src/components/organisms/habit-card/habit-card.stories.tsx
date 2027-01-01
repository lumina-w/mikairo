import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import {
  CalendarClock,
  Check,
  CircleCheck,
  Hourglass,
  Pencil,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Target,
  Telescope,
  X,
} from 'lucide-react';
import type { ComponentProps } from 'react';
import { Button } from '@/components/atoms/button';
import { HabitCard } from '@/components/organisms/habit-card';

const column: Decorator = (Story) => (
  <div className="w-full max-w-110">
    <Story />
  </div>
);

const waterActions = (
  <>
    <Button icon={Plus} size="sm">
      250 ml
    </Button>
    <Button icon={Pencil} size="sm" variant="secondary">
      Log
    </Button>
  </>
);

type Days = NonNullable<ComponentProps<typeof HabitCard>['week']>['days'];

const days = (...states: Days[number]['state'][]): Days => {
  const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const words = { done: 'done', scheduled: 'to do', 'not-scheduled': 'not scheduled' };
  return names.map((name, index) => {
    const state = states[index] ?? 'scheduled';
    return { label: `${name}: ${words[state]}`, letter: name.charAt(0), state };
  });
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/HabitCard',
  component: HabitCard,
  tags: ['beta'],
  args: {
    actions: waterActions,
    color: 'blue',
    controlLabel: 'Drink water: in progress',
    href: '#habit',
    kind: { label: 'Several times a day', icon: Repeat, frequency: 'Daily' },
    meta: 'Health · Water',
    progress: {
      max: 2000,
      minimum: 1500,
      summary: '1.2 L · min 1.5 L · target 2 L',
      value: 1200,
      valueText: '1.2 L of 2 L, minimum 1.5 L',
    },
    status: 'in-progress',
    statusLabel: 'In progress',
    streak: { count: 14, label: '14 day streak' },
    title: 'Drink water',
    week: { days: days('done', 'done'), summary: '2 of 7 this week' },
  },
  argTypes: { actions: { control: false } },
  decorators: [column],
} satisfies Meta<typeof HabitCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const YesOrNo: Story = {
  tags: ['!dev'],
  args: {
    actions: (
      <>
        <Button icon={Check} size="sm">
          I did it
        </Button>
        <Button icon={X} size="sm" variant="secondary">
          I did not do it
        </Button>
      </>
    ),
    color: 'violet',
    controlLabel: 'Meditate: not logged yet',
    kind: { label: 'Yes or no', icon: CircleCheck, frequency: 'Daily' },
    meta: 'Mind · Calm',
    progress: { max: 1, summary: '0 of 1 time', value: 0, valueText: '0 of 1 time' },
    status: 'pending',
    statusLabel: 'Not logged yet',
    streak: { count: 3, label: '3 day streak' },
    title: 'Meditate',
  },
};

const change = (
  <Button icon={RotateCcw} size="sm" variant="secondary">
    Change
  </Button>
);

export const Answered: Story = {
  tags: ['!dev'],
  args: {
    ...YesOrNo.args,
    actions: change,
    controlLabel: 'Meditate: you did not do it',
    status: 'missed',
    statusLabel: 'You did not do it',
  },
};

export const Quit: Story = {
  tags: ['!dev'],
  args: {
    actions: change,
    color: 'rose',
    controlLabel: 'No smoking: clean day',
    kind: { label: 'Yes or no', icon: CircleCheck, frequency: 'Daily' },
    meta: 'Health · Body',
    progress: { max: 1, summary: '0 · limit 0', value: 0, valueText: '0 of a limit of 0' },
    status: 'goal-met',
    statusLabel: 'Clean day',
    title: 'No smoking',
  },
};

export const OverLimit: Story = {
  tags: ['!dev'],
  args: {
    ...Quit.args,
    controlLabel: 'No smoking: you relapsed',
    progress: { max: 1, summary: '1 · limit 0', value: 1, valueText: '1 of a limit of 0' },
    status: 'over-limit',
    statusLabel: 'You relapsed',
  },
};

export const LaterDay: Story = {
  tags: ['!dev'],
  args: {
    actions: undefined,
    controlLabel: 'Drink water: cannot be logged yet',
    note: 'You can log it from the day before.',
    progress: {
      max: 2000,
      minimum: 1500,
      summary: '0 L · min 1.5 L · target 2 L',
      value: 0,
      valueText: '0 L of 2 L, minimum 1.5 L',
    },
    status: 'pending',
    statusLabel: 'Cannot be logged yet',
  },
};

export const MinimumMet: Story = {
  tags: ['!dev'],
  args: {
    progress: {
      max: 2000,
      minimum: 1500,
      summary: '1.6 L · min 1.5 L · target 2 L',
      value: 1600,
      valueText: '1.6 L of 2 L, minimum met',
    },
    status: 'min-met',
    statusLabel: 'Minimum met',
  },
};

export const TargetMet: Story = {
  tags: ['!dev'],
  args: {
    actions: undefined,
    note: 'Target reached: 5 coins.',
    progress: {
      max: 2000,
      minimum: 1500,
      summary: '2.1 L · min 1.5 L · target 2 L',
      value: 2100,
      valueText: '2.1 L of 2 L, target met',
    },
    status: 'goal-met',
    statusLabel: 'Target met',
  },
};

export const Weekdays: Story = {
  tags: ['!dev'],
  args: {
    actions: (
      <Button icon={Pencil} size="sm">
        Log
      </Button>
    ),
    atRiskLabel: 'At risk this week',
    color: 'green',
    controlLabel: 'Run: not logged yet',
    kind: { label: 'Yes or no', icon: CircleCheck, frequency: '3 times a week' },
    meta: 'Fitness · Body',
    progress: {
      max: 3,
      minimum: 3,
      summary: '1 of 3 runs this week',
      value: 1,
      valueText: '1 of 3 runs',
    },
    status: 'pending',
    statusLabel: 'Not logged yet',
    streak: { count: 4, label: '4 week streak', unit: 'weeks' },
    title: 'Run',
    week: {
      days: days(
        'done',
        'not-scheduled',
        'scheduled',
        'not-scheduled',
        'scheduled',
        'not-scheduled',
        'not-scheduled',
      ),
      summary: '1 of 3 this week',
    },
  },
};

export const CalendarHabit: Story = {
  tags: ['!dev'],
  args: {
    actions: (
      <Button
        disabled
        disabledReason="You can start it at 3:00 PM, from 5 minutes before."
        icon={Play}
        size="sm"
      >
        Start session
      </Button>
    ),
    color: 'indigo',
    controlLabel: 'Deep work: starts at 3:00 PM',
    kind: { label: 'With calendar', icon: CalendarClock, frequency: 'Daily' },
    meta: 'Work · Today 3:00 to 5:00 PM',
    progress: {
      max: 120,
      minimum: 90,
      summary: '0 min · min 90 min · target 2 h',
      value: 0,
      valueText: '0 minutes of 2 hours, minimum 90 minutes',
    },
    status: 'pending',
    statusLabel: 'Starts at 3:00 PM',
    title: 'Deep work',
  },
};

export const Protected: Story = {
  tags: ['!dev'],
  args: {
    actions: undefined,
    controlLabel: 'Drink water: protected by a freeze',
    note: 'A freeze kept your streak.',
    progress: {
      max: 2000,
      minimum: 1500,
      summary: '0 L · min 1.5 L · target 2 L',
      value: 0,
      valueText: '0 L of 2 L',
    },
    status: 'protected',
    statusLabel: 'Protected',
  },
};

export const NotSynced: Story = {
  tags: ['!dev'],
  args: { pendingSyncLabel: 'Not synced' },
};

export const OpensDetail: Story = {
  tags: ['!dev'],
  args: { href: undefined, onTitleClick: () => undefined, titleHint: 'See the detail' },
};

export const Goal: Story = {
  tags: ['!dev'],
  args: {
    actions: (
      <Button icon={Pencil} size="sm" variant="secondary">
        Record
      </Button>
    ),
    color: 'indigo',
    controlLabel: 'Read more: in progress',
    kind: {
      label: 'Monthly goal',
      icon: Target,
      frequency: 'January',
      due: { icon: Hourglass, label: '6 days left', tone: 'warning' },
    },
    meta: 'Mind · Learning',
    objective: { icon: Telescope, label: 'For: Learn every week' },
    progress: {
      max: 100,
      minimum: 60,
      summary: '40% progress · 60% expected',
      value: 40,
      valueText: '40% progress',
    },
    streak: undefined,
    title: 'Read more',
    week: undefined,
  },
};

export const OutsideDay: Story = {
  tags: ['!dev'],
  render: () => (
    <HabitCard
      color="blue"
      feeds={{
        icon: Target,
        label: 'Goal: Sleep and eat better',
        hint: 'See the goal',
        onOpen: () => undefined,
      }}
      horizon="Horizon until March 31"
      kind={{ label: 'Several times a day', icon: Repeat, frequency: 'Daily' }}
      meta="Health · Water"
      notices={[
        { label: 'Calendar unlinked', tone: 'warning' },
        { label: 'Changes on January 4', tone: 'info' },
      ]}
      onTitleClick={() => undefined}
      rules={['Minimum 1.5 L', 'Target 2 L']}
      streak={{ count: 14, label: '14 day streak' }}
      title="Drink water"
      titleHint="See the detail"
    />
  ),
};
