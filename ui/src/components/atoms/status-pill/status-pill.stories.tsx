import type { Meta, StoryObj } from '@storybook/react-vite';
import { Archive, CalendarSync } from 'lucide-react';
import { StatusPill } from '@/components/atoms/status-pill';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/StatusPill',
  component: StatusPill,
  tags: ['beta'],
  args: { children: 'Active' },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof StatusPill>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Info: Story = { tags: ['!dev'], args: { tone: 'info', children: 'Starting value' } };
export const Success: Story = { tags: ['!dev'], args: { tone: 'success', children: 'Approved' } };
export const Warning: Story = { tags: ['!dev'], args: { tone: 'warning', children: 'To close' } };
export const Danger: Story = { tags: ['!dev'], args: { tone: 'danger', children: 'Failed' } };
export const Gold: Story = { tags: ['!dev'], args: { tone: 'gold', children: 'Target reached' } };
export const WithIcon: Story = { tags: ['!dev'], args: { icon: Archive, children: 'Archived' } };
export const Rescheduled: Story = {
  tags: ['!dev'],
  args: { icon: CalendarSync, children: 'Rescheduled' },
};
