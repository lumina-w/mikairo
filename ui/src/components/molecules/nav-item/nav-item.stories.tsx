import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { CalendarCheck, Ellipsis } from 'lucide-react';
import { NavItem } from '@/components/molecules/nav-item';

const inSidebar: Decorator = (Story) => (
  <div className="w-full max-w-56 bg-surface p-2">
    <Story />
  </div>
);
const inBar: Decorator = (Story) => (
  <div className="flex w-full max-w-18 bg-surface">
    <Story />
  </div>
);
const inRail: Decorator = (Story) => (
  <div className="flex w-full max-w-18 justify-center bg-surface py-2">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/NavItem',
  component: NavItem,
  tags: ['beta'],
  args: { href: '#today', icon: CalendarCheck, label: 'Today', layout: 'row' },
  argTypes: { icon: { control: false } },
  decorators: [inSidebar],
} satisfies Meta<typeof NavItem>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Current: Story = { tags: ['!dev'], args: { current: true } };
export const WithBadge: Story = {
  tags: ['!dev'],
  args: { badge: { count: 3, label: '3 sessions waiting' } },
};
export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['a'] } } };
export const Focus: Story = { tags: ['!dev'], parameters: { pseudo: { focusVisible: ['a'] } } };
export const Active: Story = { tags: ['!dev'], parameters: { pseudo: { active: ['a'] } } };

export const Bar: Story = { tags: ['!dev'], args: { layout: 'bar' }, decorators: [inBar] };
export const BarCurrent: Story = {
  tags: ['!dev'],
  args: { layout: 'bar', current: true },
  decorators: [inBar],
};
export const BarWithBadge: Story = {
  tags: ['!dev'],
  args: { layout: 'bar', badge: { count: 3, label: '3 sessions waiting' } },
  decorators: [inBar],
};
export const More: Story = {
  tags: ['!dev'],
  args: {
    layout: 'bar',
    href: undefined,
    icon: Ellipsis,
    label: 'More',
    expanded: false,
    onClick: () => undefined,
  },
  decorators: [inBar],
};

export const Rail: Story = { tags: ['!dev'], args: { layout: 'rail' }, decorators: [inRail] };
export const RailCurrent: Story = {
  tags: ['!dev'],
  args: { layout: 'rail', current: true },
  decorators: [inRail],
};
