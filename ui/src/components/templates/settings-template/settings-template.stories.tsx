import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import {
  Bell,
  CalendarDays,
  Lock,
  MonitorSmartphone,
  RefreshCw,
  Settings,
  Timer,
  User,
} from 'lucide-react';
import { ListRow } from '@/components/molecules/list-row';
import { ListSection } from '@/components/molecules/list-section';
import { NavItem } from '@/components/molecules/nav-item';
import { SettingsTemplate } from '@/components/templates/settings-template';

/** A desktop content column, wide enough for the sub-navigation, shown at half scale in the docs. */
const desktop: Decorator = (Story) => (
  <div data-desktop-preview="" className="w-240">
    <Story />
  </div>
);

const nav = [
  <NavItem key="general" icon={Settings} label="General" href="#general" current />,
  <NavItem key="calendar" icon={CalendarDays} label="Calendar" href="#calendar" />,
  <NavItem key="notifications" icon={Bell} label="Notifications" href="#notifications" />,
  <NavItem key="focus" icon={Timer} label="Focus" href="#focus" />,
  <NavItem key="privacy" icon={Lock} label="Privacy" href="#privacy" />,
  <NavItem key="sessions" icon={MonitorSmartphone} label="Sessions" href="#sessions" />,
  <NavItem key="sync" icon={RefreshCw} label="Sync" href="#sync" />,
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Templates/SettingsTemplate',
  component: SettingsTemplate,
  tags: ['beta'],
  args: {
    navLabel: 'Settings',
    nav,
    children: (
      <ListSection title="Profile">
        <ListRow as="li" divider icon={User} title="Name" value="Valentina" />
        <ListRow as="li" divider icon={Lock} title="Email" value="valentina@example.com" />
      </ListSection>
    ),
  },
  argTypes: { children: { control: false }, nav: { control: false } },
  decorators: [desktop],
} satisfies Meta<typeof SettingsTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
