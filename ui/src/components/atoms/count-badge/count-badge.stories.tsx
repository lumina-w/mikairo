import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Bell } from 'lucide-react';
import { CountBadge } from '@/components/atoms/count-badge';
import { Icon } from '@/components/atoms/icon';

// The badge as the product places it: over the top end corner of the bell icon.
const onBell: Decorator = (Story) => (
  <span className="relative inline-flex text-fg-muted">
    <Icon icon={Bell} size="lg" />
    <span className="absolute -end-1 -top-1 inline-flex">
      <Story />
    </span>
  </span>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/CountBadge',
  component: CountBadge,
  tags: ['beta'],
  args: { count: 3, label: '3 unread notifications' },
} satisfies Meta<typeof CountBadge>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Dot: Story = { tags: ['!dev'], args: { count: undefined, label: 'New notices' } };
export const Overflow: Story = {
  tags: ['!dev'],
  args: { count: 12, label: '12 unread notifications' },
};
export const HighMax: Story = {
  tags: ['!dev'],
  args: { count: 128, max: 99, label: '128 unread notifications' },
};
export const Locale: Story = {
  tags: ['!dev'],
  args: { count: 1500, max: 9999, locale: 'de-DE', label: '1500 unread notifications' },
};
export const OnBell: Story = { tags: ['!dev'], decorators: [onBell] };
export const DotOnBell: Story = {
  tags: ['!dev'],
  args: { count: undefined, label: 'New notices' },
  decorators: [onBell],
};
