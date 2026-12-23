import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  CalendarCheck,
  CalendarDays,
  ChartColumn,
  Ellipsis,
  ListChecks,
  Settings,
  ShoppingBag,
  Target,
  Timer,
  Watch,
} from 'lucide-react';
import { Card } from '@/components/atoms/card';
import { Text } from '@/components/atoms/text';
import { CoinCounter } from '@/components/molecules/coin-counter';
import { NavItem } from '@/components/molecules/nav-item';
import { NotificationBell } from '@/components/molecules/notification-bell';
import { AppHeader, type AppHeaderLayout } from '@/components/organisms/app-header';
import { BottomNav } from '@/components/organisms/bottom-nav';
import { MiniTimer, type MiniTimerLayout } from '@/components/organisms/mini-timer';
import { SideNav } from '@/components/organisms/side-nav';
import { AppShell } from '@/components/templates/app-shell';
import { deviceFrame } from '@/foundations/desktop-frame';

function header(layout: AppHeaderLayout, withTimer = false) {
  return (
    <AppHeader
      heading="Week 51"
      subheading="15 to 21 December"
      productName="Mi Kairo"
      layout={layout}
      timer={withTimer ? timer('header') : undefined}
    >
      <NotificationBell
        href="#notifications"
        count={3}
        label="Notifications, 3 unread"
        locale="en-US"
      />
      <CoinCounter balance={120} label="120 coins" locale="en-US" />
    </AppHeader>
  );
}

const sideNav = (
  <SideNav
    label="Main"
    productName="Mi Kairo"
    layout="sidebar"
    className="h-full"
    secondary={
      <>
        <NavItem href="#shop" icon={ShoppingBag} label="Shop" />
        <NavItem href="#settings" icon={Settings} label="Settings" />
      </>
    }
  >
    <NavItem href="#today" icon={CalendarCheck} label="Today" current />
    <NavItem href="#goals" icon={Target} label="Goals" />
    <NavItem href="#habits" icon={ListChecks} label="Habits" />
    <NavItem href="#sessions" icon={Timer} label="Sessions" />
    <NavItem href="#stopwatch" icon={Watch} label="Stopwatch" />
    <NavItem href="#calendar" icon={CalendarDays} label="Calendar" />
    <NavItem href="#reports" icon={ChartColumn} label="Reports" />
  </SideNav>
);

const bottomNav = (
  <BottomNav label="Main">
    <NavItem href="#today" icon={CalendarCheck} label="Today" current />
    <NavItem href="#goals" icon={Target} label="Goals" />
    <NavItem href="#sessions" icon={Timer} label="Sessions" />
    <NavItem href="#reports" icon={ChartColumn} label="Reports" />
    <NavItem icon={Ellipsis} label="More" expanded={false} onClick={() => undefined} />
  </BottomNav>
);

const content = (
  <div className="flex flex-col gap-4">
    <Text as="h1" variant="heading1">
      Today
    </Text>
    {['Read', 'Run', 'Meditate', 'Write'].map((habit) => (
      <Card key={habit}>
        <Text as="p" variant="body">
          {habit}
        </Text>
      </Card>
    ))}
  </div>
);

function timer(layout: MiniTimerLayout) {
  return (
    <MiniTimer
      href="#session"
      layout={layout}
      habit="Read"
      phase="focus"
      phaseLabel={layout === 'header' ? 'Focus' : 'Focus · cycle 2 of 4'}
      time={1085}
      timeLabel="18 minutes 5 seconds left"
      rounding="ceil"
      locale="en"
      pauseLabel="Pause"
      resumeLabel="Resume"
      onPause={() => undefined}
      onResume={() => undefined}
    />
  );
}

const miniTimer = timer('floating');

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Templates/AppShell',
  component: AppShell,
  tags: ['beta'],
  parameters: { layout: 'padded' },
  args: {
    layout: 'mobile',
    mainId: 'app-shell-main',
    header: header('mobile'),
    sideNav,
    bottomNav,
    children: content,
  },
  argTypes: {
    header: { control: false },
    sideNav: { control: false },
    bottomNav: { control: false },
    miniTimer: { control: false },
    overlays: { control: false },
    children: { control: false },
  },
  decorators: [
    deviceFrame(
      'relative h-160 w-full max-w-90 translate-x-0 overflow-hidden rounded-card border border-border',
    ),
  ],
} satisfies Meta<typeof AppShell>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithMiniTimer: Story = { tags: ['!dev'], args: { miniTimer } };
export const Desktop: Story = {
  tags: ['!dev'],
  args: { layout: 'desktop', header: header('desktop') },
  parameters: { desktop: true },
};
export const DesktopWithTimer: Story = {
  tags: ['!dev'],
  args: { layout: 'desktop', header: header('desktop', true) },
  parameters: { desktop: true },
};

const railNav = (
  <SideNav
    label="Main"
    productName="Mi Kairo"
    layout="rail"
    className="h-full"
    secondary={
      <>
        <NavItem href="#shop" icon={ShoppingBag} label="Shop" />
        <NavItem href="#settings" icon={Settings} label="Settings" />
      </>
    }
  >
    <NavItem href="#today" icon={CalendarCheck} label="Today" current />
    <NavItem href="#goals" icon={Target} label="Goals" />
    <NavItem href="#habits" icon={ListChecks} label="Habits" />
    <NavItem href="#sessions" icon={Timer} label="Sessions" />
    <NavItem href="#calendar" icon={CalendarDays} label="Calendar" />
  </SideNav>
);

// The tablet arrangement: the SideNav as a rail beside the desktop header.
export const Tablet: Story = {
  tags: ['!dev'],
  args: { layout: 'desktop', header: header('desktop'), sideNav: railNav },
  parameters: { desktop: true },
};
