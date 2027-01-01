import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { GoalPaceRow } from '@/components/molecules/goal-pace-row';

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-md">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/GoalPaceRow',
  component: GoalPaceRow,
  tags: ['beta'],
  args: {
    title: 'Run a 10 km race',
    horizonLabel: 'Monthly goal',
    locale: 'en-US',
    status: 'active',
    statusLabel: 'Active',
    progress: 62,
    expected: 55,
    labels: { progress: 'Progress', expected: 'Expected' },
    progressText: (progress: string, expected: string) => `${progress}, expected ${expected}`,
  },
  argTypes: { labels: { control: false }, progressText: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof GoalPaceRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Behind: Story = {
  tags: ['!dev'],
  args: { progress: 30, expected: 55 },
};

export const OpensDetail: Story = {
  tags: ['!dev'],
  args: { onTitleClick: () => undefined, titleHint: 'See the detail' },
};

export const Weekly: Story = {
  tags: ['!dev'],
  args: {
    title: 'Run 15 km this week',
    horizonLabel: 'Weekly goal',
    color: 'orange',
    progress: 80,
    expected: 71,
  },
};

export const Approved: Story = {
  tags: ['!dev'],
  args: { status: 'approved', statusLabel: 'Approved', progress: 100, expected: 100 },
};

export const Failed: Story = {
  tags: ['!dev'],
  args: { status: 'failed', statusLabel: 'Failed', progress: 48, expected: 100 },
};

export const Archived: Story = {
  tags: ['!dev'],
  args: { status: 'archived', statusLabel: 'Archived', progress: 20, expected: 100 },
};

export const Rescheduled: Story = {
  tags: ['!dev'],
  args: { status: 'rescheduled', statusLabel: 'Rescheduled', progress: 35, expected: 100 },
};
