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
import { DesktopFrame } from '@/foundations/desktop-frame';
import { cn } from '@/lib/cn';

/**
 * The column the template fills, drawn as a visible frame so the content reads centred in its card:
 * phone wide by default, tablet wide (768 px) with `parameters.tablet`, and on the shared 1280 px
 * screen with `parameters.desktop`, where the frame is the AppShell's content column. With
 * `layout="responsive"` the template switches on the width of this frame, not of the window.
 */
const frame: Decorator = (Story, { parameters }) => {
  if (parameters.desktop)
    return (
      <DesktopFrame height="auto">
        <div className="p-8">
          <div className="mx-auto max-w-desktop rounded-card border border-border p-6">
            <Story />
          </div>
        </div>
      </DesktopFrame>
    );
  return (
    <div
      className={cn(
        'w-full rounded-card border border-border p-3',
        parameters.tablet ? 'max-w-tablet' : 'max-w-90',
      )}
    >
      <Story />
    </div>
  );
};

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
    layout: 'responsive',
    nav,
    children: (
      <ListSection title="Profile">
        <ListRow as="li" divider icon={User} title="Name" value="Valentina" />
        <ListRow as="li" divider icon={Lock} title="Email" value="valentina@example.com" />
      </ListSection>
    ),
  },
  argTypes: { children: { control: false }, nav: { control: false } },
  decorators: [frame],
} satisfies Meta<typeof SettingsTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Mobile: Story = { tags: ['!dev'], args: { layout: 'mobile' } };

export const Tablet: Story = {
  tags: ['!dev'],
  args: { layout: 'responsive' },
  parameters: { tablet: true },
};

export const Desktop: Story = {
  tags: ['!dev'],
  args: { layout: 'desktop' },
  parameters: { desktop: true },
};

export const ResponsiveDesktop: Story = {
  tags: ['!dev'],
  args: { layout: 'responsive' },
  parameters: { desktop: true },
};

export const DesktopOtherPage: Story = {
  tags: ['!dev'],
  args: {
    layout: 'desktop',
    nav: nav.map((item, index) =>
      index === 3 ? (
        <NavItem key="focus" icon={Timer} label="Focus" href="#focus" current />
      ) : index === 0 ? (
        <NavItem key="general" icon={Settings} label="General" href="#general" />
      ) : (
        item
      ),
    ),
    children: (
      <ListSection title="Focus">
        <ListRow as="li" divider icon={Timer} title="Session length" value="25 minutes" />
        <ListRow as="li" divider icon={Bell} title="Sound at the end" value="On" />
      </ListSection>
    ),
  },
  parameters: { desktop: true },
};
