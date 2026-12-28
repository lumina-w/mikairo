import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { CalendarCheck } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import {
  CheckpointTimeline,
  type CheckpointTimelineItem,
} from '@/components/molecules/checkpoint-timeline';

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-md">
    <Story />
  </div>
);

const items: CheckpointTimelineItem[] = [
  {
    id: 'h1',
    period: 'First half of the year',
    expected: '20,000 followers',
    state: 'open',
    stateLabel: 'Open',
  },
  {
    id: 'q1',
    nested: true,
    period: 'First quarter',
    expected: '12,000 followers',
    note: 'Ended with 12,400',
    state: 'reached',
    stateLabel: 'Reached',
  },
  {
    id: 'q2',
    nested: true,
    period: 'Second quarter',
    expected: '20,000 followers',
    state: 'open',
    stateLabel: 'Open',
    actions: (
      <div className="flex">
        <Button size="sm" variant="secondary" icon={CalendarCheck}>
          Plan this quarter
        </Button>
      </div>
    ),
  },
  {
    id: 'h2',
    period: 'Second half of the year',
    expected: '50,000 followers',
    note: 'Opens on 28 June',
    state: 'locked',
    stateLabel: 'Locked',
  },
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/CheckpointTimeline',
  component: CheckpointTimeline,
  tags: ['beta'],
  args: { label: 'Checkpoints of the year', items },
  argTypes: { items: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof CheckpointTimeline>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Quarters: Story = {
  tags: ['!dev'],
  args: { items: items.filter((item) => item.nested).map((item) => ({ ...item, nested: false })) },
};

export const Locked: Story = {
  tags: ['!dev'],
  args: { items: items.filter((item) => item.state === 'locked') },
};

export const Open: Story = {
  tags: ['!dev'],
  args: {
    items: items.filter((item) => item.id === 'q2').map((item) => ({ ...item, nested: false })),
  },
};

export const Reached: Story = {
  tags: ['!dev'],
  args: {
    items: items
      .filter((item) => item.state === 'reached')
      .map((item) => ({ ...item, nested: false })),
  },
};

export const Missed: Story = {
  tags: ['!dev'],
  args: {
    items: [
      {
        id: 'q1',
        period: 'First quarter',
        expected: '12,000 followers',
        note: 'Ended with 9,800',
        state: 'missed',
        stateLabel: 'Missed',
      },
    ],
  },
};
