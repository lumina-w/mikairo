import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Pencil, Play, Plus } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { HabitCard } from '@/components/organisms/habit-card';

const column: Decorator = (Story) => (
  <div className="w-full max-w-110">
    <Story />
  </div>
);

const waterActions = (
  <>
    <Button icon={Plus} size="sm" variant="secondary">
      250 ml
    </Button>
    <Button icon={Pencil} size="sm" variant="secondary">
      Log amount
    </Button>
  </>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/HabitCard',
  component: HabitCard,
  tags: ['beta'],
  args: {
    actions: waterActions,
    color: 'blue',
    controlLabel: 'Log water for today',
    href: '#habit',
    meta: 'Health · Daily',
    onStatusClick: () => undefined,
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
    actions: undefined,
    color: 'violet',
    controlLabel: 'Mark Meditate done',
    meta: 'Mind · Daily',
    pressed: false,
    progress: { max: 1, summary: '0 of 1 time', value: 0, valueText: '0 of 1 time' },
    status: 'pending',
    statusLabel: 'To do',
    streak: { count: 3, label: '3 day streak' },
    title: 'Meditate',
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
      <Button icon={Pencil} size="sm" variant="secondary">
        Log run
      </Button>
    ),
    atRiskLabel: 'At risk this week',
    color: 'green',
    controlLabel: 'Log Run for today',
    meta: 'Fitness · Mon, Wed, Fri',
    progress: {
      max: 3,
      minimum: 3,
      summary: '1 of 3 runs this week',
      value: 1,
      valueText: '1 of 3 runs',
    },
    statusLabel: 'Due today',
    streak: { count: 4, label: '4 week streak', unit: 'weeks' },
    title: 'Run',
    week: {
      days: [
        { label: 'Monday: done', letter: 'M', state: 'done' },
        { label: 'Tuesday: not scheduled', letter: 'T', state: 'not-scheduled' },
        { label: 'Wednesday: scheduled', letter: 'W', state: 'scheduled' },
        { label: 'Thursday: not scheduled', letter: 'T', state: 'not-scheduled' },
        { label: 'Friday: scheduled', letter: 'F', state: 'scheduled' },
        { label: 'Saturday: not scheduled', letter: 'S', state: 'not-scheduled' },
        { label: 'Sunday: not scheduled', letter: 'S', state: 'not-scheduled' },
      ],
      summary: '1 of 3 this week',
    },
  },
};

export const CalendarHabit: Story = {
  tags: ['!dev'],
  args: {
    actions: (
      <Button icon={Play} size="sm" fullWidth>
        Start session
      </Button>
    ),
    color: 'indigo',
    controlLabel: 'Deep work: 40 of 120 minutes',
    meta: 'Work · Today 8:00 to 12:00',
    onStatusClick: undefined,
    progress: {
      max: 120,
      minimum: 90,
      summary: '40 min · min 90 min · target 2 h',
      value: 40,
      valueText: '40 minutes of 2 hours, minimum 90 minutes',
    },
    title: 'Deep work',
  },
};

export const Protected: Story = {
  tags: ['!dev'],
  args: {
    actions: undefined,
    controlLabel: 'Drink water: protected by a freeze',
    note: 'A freeze kept your streak.',
    onStatusClick: undefined,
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
