import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { HabitRow } from '@/components/molecules/habit-row';

const frame: Decorator = (Story) => (
  <ul className="m-0 w-full max-w-120 list-none rounded-card border border-border bg-surface p-0">
    <Story />
  </ul>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/HabitRow',
  component: HabitRow,
  tags: ['beta'],
  args: {
    as: 'li',
    color: 'blue',
    description: 'Water · 2 L a day · Daily',
    href: '#habit',
    kind: 'build',
    kindLabel: 'Build',
    locale: 'en',
    streak: { count: 14, label: '14 day streak' },
    title: 'Drink water',
  },
  argTypes: { children: { control: false } },
  decorators: [frame],
} satisfies Meta<typeof HabitRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Quit: Story = {
  tags: ['!dev'],
  args: {
    color: 'violet',
    description: 'Social media · at most 30 min a day · Daily',
    kind: 'quit',
    kindLabel: 'Quit',
    streak: { count: 5, label: '5 day streak' },
    title: 'Less scrolling',
  },
};

export const Weekly: Story = {
  tags: ['!dev'],
  args: {
    color: 'indigo',
    description: 'Reading · 3 times a week',
    streak: { count: 6, label: '6 week streak', unit: 'weeks' },
    title: 'Read a chapter',
  },
};

export const Archived: Story = {
  tags: ['!dev'],
  args: {
    archived: true,
    archivedLabel: 'Archived',
    streak: { count: 23, label: '23 day streak, frozen while archived' },
    title: 'Morning run',
  },
};

export const NoStreak: Story = {
  tags: ['!dev'],
  args: { streak: undefined, title: 'Stretch before bed' },
};
