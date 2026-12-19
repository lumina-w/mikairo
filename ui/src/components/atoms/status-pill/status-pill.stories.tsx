import type { Meta, StoryObj } from '@storybook/react-vite';
import { Archive, CalendarSync, Check, CircleDot, Clock, Flag, Trophy, X } from 'lucide-react';
import { StatusPill } from '@/components/atoms/status-pill';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/StatusPill',
  component: StatusPill,
  tags: ['beta'],
  args: { children: 'Active', icon: CircleDot },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof StatusPill>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Info: Story = {
  tags: ['!dev'],
  args: { tone: 'info', icon: Flag, children: 'Starting value' },
};
export const Success: Story = {
  tags: ['!dev'],
  args: { tone: 'success', icon: Check, children: 'Approved' },
};
export const Warning: Story = {
  tags: ['!dev'],
  args: { tone: 'warning', icon: Clock, children: 'To close' },
};
export const Danger: Story = {
  tags: ['!dev'],
  args: { tone: 'danger', icon: X, children: 'Failed' },
};
export const Gold: Story = {
  tags: ['!dev'],
  args: { tone: 'gold', icon: Trophy, children: 'Target reached' },
};
export const Archived: Story = { tags: ['!dev'], args: { icon: Archive, children: 'Archived' } };
export const Rescheduled: Story = {
  tags: ['!dev'],
  args: { icon: CalendarSync, children: 'Rescheduled' },
};
