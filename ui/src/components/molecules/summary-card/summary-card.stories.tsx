import type { Meta, StoryObj } from '@storybook/react-vite';
import { Clock, Flag, Sparkles, TrendingUp } from 'lucide-react';
import { SummaryCard } from '@/components/molecules/summary-card';
import { deviceFrame } from '@/foundations/desktop-frame';

const day = {
  icon: undefined,
  title: 'Your day',
  value: '3 of 5 at their minimum',
  detail: '2 still to go today',
  action: undefined,
  progress: { value: 0.6, text: '60%' },
  breakdown: [
    { id: 'build', label: 'Habits to build', done: 1, total: 3, valueText: '1 of 3' },
    { id: 'quit', label: 'Habits to quit', done: 2, total: 2, valueText: '2 of 2' },
    { id: 'tasks', label: 'Tasks', done: 1, total: 4, valueText: '1 of 4' },
  ],
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/SummaryCard',
  component: SummaryCard,
  tags: ['beta'],
  args: {
    icon: TrendingUp,
    title: 'Your level',
    value: 'Beginner',
    detail: 'Start with one habit',
    action: { label: 'Change level', ariaLabel: 'Change level: your level', href: '#level' },
  },
  argTypes: { icon: { control: false }, action: { control: false } },
  decorators: [deviceFrame('w-full max-w-md', { className: 'p-8', height: 'auto' })],
} satisfies Meta<typeof SummaryCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ValueOnly: Story = {
  tags: ['!dev'],
  args: {
    icon: Clock,
    title: 'Your daily time',
    value: '30 minutes',
    detail: undefined,
    action: undefined,
  },
};
export const WithButton: Story = {
  tags: ['!dev'],
  args: {
    icon: Sparkles,
    title: 'What helps you',
    value: 'Reminders and streaks',
    detail: undefined,
    action: { label: 'Change', ariaLabel: 'Change: what helps you', onClick: () => {} },
  },
};
export const Sunken: Story = {
  tags: ['!dev'],
  args: {
    icon: Flag,
    title: 'Where you start',
    value: 'Health',
    detail: 'Sleep and movement',
    action: undefined,
    tone: 'sunken',
  },
};
export const WithProgress: Story = { tags: ['!dev'], args: day };
export const ProgressDone: Story = {
  tags: ['!dev'],
  args: {
    ...day,
    value: '5 of 5 at their minimum',
    detail: 'Everything at its minimum today',
    progress: { value: 1, text: '100%' },
    breakdown: [
      { id: 'build', label: 'Habits to build', done: 3, total: 3, valueText: '3 of 3' },
      { id: 'quit', label: 'Habits to quit', done: 2, total: 2, valueText: '2 of 2' },
    ],
  },
};
export const DesktopWithProgress: Story = {
  tags: ['!dev'],
  args: day,
  parameters: { desktop: true },
};
export const Loading: Story = { tags: ['!dev'], args: { loading: true } };
export const LoadingProgress: Story = { tags: ['!dev'], args: { ...day, loading: true } };
export const LinkHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['a'] } },
};
export const LinkFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['a'] } },
};
