import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarCheck, ChartColumn, Ellipsis, Target, Timer } from 'lucide-react';
import { NavItem } from '@/components/molecules/nav-item';
import { BottomNav } from '@/components/organisms/bottom-nav';

function items({ current = 'today', expanded = false } = {}) {
  return [
    <NavItem
      key="today"
      href="#today"
      icon={CalendarCheck}
      label="Today"
      current={current === 'today'}
    />,
    <NavItem key="goals" href="#goals" icon={Target} label="Goals" current={current === 'goals'} />,
    <NavItem
      key="sessions"
      href="#sessions"
      icon={Timer}
      label="Sessions"
      badge={{ count: 1, label: '1 session running' }}
    />,
    <NavItem key="reports" href="#reports" icon={ChartColumn} label="Reports" />,
    <NavItem
      key="more"
      icon={Ellipsis}
      label="More"
      current={current === 'more'}
      expanded={expanded}
      onClick={() => undefined}
    />,
  ];
}

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/BottomNav',
  component: BottomNav,
  tags: ['beta'],
  args: { label: 'Main', children: items() },
  argTypes: { children: { control: false } },
  decorators: [
    (Story) => (
      <div className="w-full max-w-90">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BottomNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const MoreCurrent: Story = {
  tags: ['!dev'],
  args: { children: items({ current: 'more' }) },
};
export const MoreOpen: Story = {
  tags: ['!dev'],
  args: { children: items({ current: 'more', expanded: true }) },
};
export const Narrow: Story = {
  tags: ['!dev'],
  decorators: [
    (Story) => (
      <div className="mx-auto w-full max-w-80">
        <Story />
      </div>
    ),
  ],
};
