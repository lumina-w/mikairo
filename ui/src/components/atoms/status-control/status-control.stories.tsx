import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { StatusControl } from '@/components/atoms/status-control';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/StatusControl',
  component: StatusControl,
  tags: ['beta'],
  args: { status: 'pending', label: 'Reading done', pressed: false, onClick: fn() },
} satisfies Meta<typeof StatusControl>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const InProgress: Story = {
  tags: ['!dev'],
  args: { status: 'in-progress', label: 'Log 250 ml of Water', pressed: undefined },
};
export const MinMet: Story = { tags: ['!dev'], args: { status: 'min-met', pressed: true } };
export const GoalMet: Story = { tags: ['!dev'], args: { status: 'goal-met', pressed: true } };
export const Missed: Story = {
  tags: ['!dev'],
  args: { status: 'missed', label: 'Reading: missed', pressed: undefined, onClick: undefined },
};
export const OverLimit: Story = {
  tags: ['!dev'],
  args: {
    status: 'over-limit',
    label: 'Coffee: over the limit',
    pressed: undefined,
    onClick: undefined,
  },
};
export const Protected: Story = {
  tags: ['!dev'],
  args: {
    status: 'protected',
    label: 'Reading: protected by a shield',
    pressed: undefined,
    onClick: undefined,
  },
};

export const Display: Story = {
  tags: ['!dev'],
  args: {
    status: 'min-met',
    label: 'Reading: minimum met',
    pressed: undefined,
    onClick: undefined,
  },
};

export const Small: Story = {
  tags: ['!dev'],
  args: {
    status: 'min-met',
    label: 'Minimum met',
    size: 'sm',
    pressed: undefined,
    onClick: undefined,
  },
};

export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };
export const HoverInProgress: Story = {
  tags: ['!dev'],
  args: InProgress.args,
  parameters: { pseudo: { hover: ['button'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
export const Active: Story = { tags: ['!dev'], parameters: { pseudo: { active: ['button'] } } };
export const Celebrate: Story = {
  tags: ['!dev'],
  args: { status: 'min-met', pressed: true, celebrate: true },
};
