import type { Meta, StoryObj } from '@storybook/react-vite';
import { CycleDots } from '@/components/atoms/cycle-dots';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/CycleDots',
  component: CycleDots,
  tags: ['beta'],
  args: { completed: 1, total: 4, label: 'Cycle 2 of 4' },
} satisfies Meta<typeof CycleDots>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const FirstCycle: Story = {
  tags: ['!dev'],
  args: { completed: 0, label: 'Cycle 1 of 4' },
};
export const Finished: Story = {
  tags: ['!dev'],
  args: { completed: 4, label: '4 of 4 cycles done' },
};
export const LongSession: Story = {
  tags: ['!dev'],
  args: { completed: 5, total: 8, label: 'Cycle 6 of 8' },
};
