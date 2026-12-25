import type { Meta, StoryObj } from '@storybook/react-vite';
import { NotificationBell } from '@/components/molecules/notification-bell';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/NotificationBell',
  component: NotificationBell,
  tags: ['beta'],
  args: { href: '#notifications', count: 3, label: 'Notifications, 3 unread', locale: 'en-US' },
} satisfies Meta<typeof NotificationBell>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const NoUnread: Story = { tags: ['!dev'], args: { count: 0, label: 'Notifications' } };
export const Capped: Story = {
  tags: ['!dev'],
  args: { count: 14, label: 'Notifications, 14 unread' },
};
export const Current: Story = {
  tags: ['!dev'],
  args: { count: 0, label: 'Notifications', current: true },
};
export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['a'] } } };
export const Active: Story = { tags: ['!dev'], parameters: { pseudo: { active: ['a'] } } };
export const Focus: Story = { tags: ['!dev'], parameters: { pseudo: { focusVisible: ['a'] } } };
