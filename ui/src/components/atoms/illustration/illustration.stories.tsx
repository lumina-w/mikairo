import type { Meta, StoryObj } from '@storybook/react-vite';
import { Illustration, illustrationNames } from '@/components/atoms/illustration';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Illustration',
  component: Illustration,
  tags: ['beta'],
  args: { name: 'verify-email' },
  argTypes: { name: { control: 'select', options: illustrationNames } },
} satisfies Meta<typeof Illustration>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
export const Labelled: Story = { tags: ['!dev'], args: { label: 'An envelope with a check mark' } };

export const EmptyArchive: Story = { tags: ['!dev'], args: { name: 'empty-archive' } };
export const EmptyDashboard: Story = { tags: ['!dev'], args: { name: 'empty-dashboard' } };
export const EmptySessions: Story = { tags: ['!dev'], args: { name: 'empty-sessions' } };
export const EmptyToday: Story = { tags: ['!dev'], args: { name: 'empty-today' } };
export const MilestoneCleanDays: Story = { tags: ['!dev'], args: { name: 'milestone-clean-days' } };
export const MilestoneConsolidated: Story = {
  tags: ['!dev'],
  args: { name: 'milestone-consolidated' },
};
export const MilestoneStreak: Story = { tags: ['!dev'], args: { name: 'milestone-streak' } };
export const NotificationsBlocked: Story = {
  tags: ['!dev'],
  args: { name: 'notifications-blocked' },
};
export const Offline: Story = { tags: ['!dev'], args: { name: 'offline' } };
export const SessionsLockedCalendar: Story = {
  tags: ['!dev'],
  args: { name: 'sessions-locked-calendar' },
};
