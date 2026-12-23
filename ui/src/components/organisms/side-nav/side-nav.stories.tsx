import type { Meta, StoryObj } from '@storybook/react-vite';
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
import { SideNav } from '@/components/organisms/side-nav';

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
  },
  argTypes: { children: { control: false }, secondary: { control: false } },
} satisfies Meta<typeof SideNav>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Rail: Story = { tags: ['!dev'], args: { layout: 'rail' } };
export const WithoutSecondary: Story = { tags: ['!dev'], args: { secondary: undefined } };
export const Responsive: Story = { tags: ['!dev'], args: { layout: 'responsive' } };
