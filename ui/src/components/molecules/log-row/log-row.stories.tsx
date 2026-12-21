import type { Meta, StoryObj } from '@storybook/react-vite';
import { Pencil, Trash2 } from 'lucide-react';
import { IconButton } from '@/components/atoms/icon-button';
import { LogRow } from '@/components/molecules/log-row';

const actions = (
  <>
    <IconButton icon={Pencil} aria-label="Edit the log of 9:40" />
    <IconButton icon={Trash2} aria-label="Delete the log of 9:40" />
  </>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/LogRow',
  component: LogRow,
  tags: ['beta'],
  args: {
    action: actions,
    moment: 'Morning',
    source: 'manual',
    sourceLabel: 'Typed in',
    value: '750 ml',
    when: 'Today, 9:40',
  },
  argTypes: { action: { control: false } },
  decorators: [
    (Story) => (
      <div className="w-full max-w-120 rounded-card border border-border bg-surface">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LogRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Stopwatch: Story = {
  tags: ['!dev'],
  args: {
    extra: '3.2 km',
    moment: undefined,
    source: 'stopwatch',
    sourceLabel: 'Stopwatch',
    value: '42 min',
    when: 'Mon 8 Dec, 18:05',
  },
};

export const Serving: Story = {
  tags: ['!dev'],
  args: { source: 'serving', sourceLabel: 'One serving', value: '250 ml', when: 'Today, 11:15' },
};

export const WithNote: Story = {
  tags: ['!dev'],
  args: {
    note: 'Walked to the office instead of taking the bus. Legs tired after the hill near the park, but worth it.',
    source: 'manual',
    sourceLabel: 'Typed in',
    value: '6,400 steps',
    moment: undefined,
    when: 'Sun 7 Dec',
  },
};

export const ReadOnly: Story = {
  tags: ['!dev'],
  args: { action: undefined, when: 'Tue 2 Dec' },
};
