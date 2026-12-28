import type { Meta, StoryObj } from '@storybook/react-vite';
import { type ComponentProps, useState } from 'react';
import {
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  ListChecks,
  Settings,
  ShoppingBag,
  Target,
  Timer,
  Watch,
} from 'lucide-react';
import { NavItem } from '@/components/molecules/nav-item';
import { SideNav, type SideNavProps } from '@/components/organisms/side-nav';

/** Stands in for the product's router link: it renders the anchor with the content SideNav gives. */
function RouterLink({ children, to, ...rest }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} {...rest}>
      {children}
    </a>
  );
}

const profile = {
  label: 'Profile',
  name: 'Ana Torres',
  detail: 'ana@example.com',
  link: <RouterLink to="#settings" />,
};

const collapseLabels = {
  collapseLabel: 'Collapse the menu',
  expandLabel: 'Expand the menu',
};

/** The product keeps the folded state; here a local state stands in for it. */
function CollapsibleSideNav({
  startCollapsed,
  ...props
}: SideNavProps & { startCollapsed: boolean }) {
  const [collapsed, setCollapsed] = useState(startCollapsed);
  return (
    <SideNav
      {...props}
      collapse={{
        ...collapseLabels,
        collapsed,
        onCollapsedChange: setCollapsed,
      }}
    />
  );
}

const main = [
  <NavItem key="today" href="#today" icon={CalendarCheck} label="Today" current />,
  <NavItem key="goals" href="#goals" icon={Target} label="Goals" />,
  <NavItem key="habits" href="#habits" icon={ListChecks} label="Habits" />,
  <NavItem
    key="sessions"
    href="#sessions"
    icon={Timer}
    label="Sessions"
    badge={{ count: 1, label: '1 session running' }}
  />,
  <NavItem key="stopwatch" href="#stopwatch" icon={Watch} label="Stopwatch" />,
  <NavItem key="calendar" href="#calendar" icon={CalendarDays} label="Calendar" />,
  <NavItem key="reports" href="#reports" icon={ChartColumn} label="Reports" />,
];
const secondary = [
  <NavItem key="shop" href="#shop" icon={ShoppingBag} label="Shop" />,
  <NavItem key="settings" href="#settings" icon={Settings} label="Settings" />,
];

const groups = [
  { label: 'My day', items: [main[0], main[5]] },
  { label: 'My plan', items: [main[1], main[2]] },
  { label: 'Focus', items: [main[3], main[4]] },
  { label: 'Progress', items: [main[6]] },
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/SideNav',
  component: SideNav,
  tags: ['beta'],
  args: {
    label: 'Main',
    productName: 'Mi Kairo',
    layout: 'sidebar',
    children: main,
    secondary,
    profile,
  },
  argTypes: {
    children: { control: false },
    collapse: { control: false },
    profile: { control: false },
    secondary: { control: false },
  },
} satisfies Meta<typeof SideNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Rail: Story = { tags: ['!dev'], args: { layout: 'rail' } };
export const WithoutSecondary: Story = {
  tags: ['!dev'],
  args: { secondary: undefined },
};
export const Responsive: Story = {
  tags: ['!dev'],
  args: { layout: 'responsive' },
};
export const WithoutProfile: Story = {
  tags: ['!dev'],
  args: { profile: undefined },
};
export const Collapsible: Story = {
  tags: ['!dev'],
  render: (args) => <CollapsibleSideNav {...args} startCollapsed={false} />,
};
export const Collapsed: Story = {
  tags: ['!dev'],
  render: (args) => <CollapsibleSideNav {...args} startCollapsed />,
};

/** The main destinations in titled groups. */
export const Grouped: Story = { tags: ['!dev'], args: { children: undefined, groups } };

/** The rail keeps a line between two groups in place of the titles. */
export const GroupedRail: Story = {
  tags: ['!dev'],
  args: { children: undefined, groups, layout: 'rail' },
};
