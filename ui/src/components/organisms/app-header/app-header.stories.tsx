import type { Meta, StoryObj } from '@storybook/react-vite';
import { Settings, UserRound } from 'lucide-react';
import { fn } from 'storybook/test';
import { AccountMenu } from '@/components/molecules/account-menu';
import { CoinCounter } from '@/components/molecules/coin-counter';
import { NotificationBell } from '@/components/molecules/notification-bell';
import { StreakFlame } from '@/components/atoms/streak-flame';
import { SyncIndicator } from '@/components/molecules/sync-indicator';
import { AppHeader } from '@/components/organisms/app-header';
import { MiniTimer } from '@/components/organisms/mini-timer';
import { deviceFrame } from '@/foundations/desktop-frame';
import type { ComponentProps } from 'react';

/** Stands in for the product's router link: it renders the anchor with the content the menu gives. */
function RouterLink({ to, children, ...rest }: ComponentProps<'a'> & { to: string }) {
  return (
    <a href={to} {...rest}>
      {children}
    </a>
  );
}

function controls({ unread = 3, offline = false } = {}) {
  return (
    <>
      {offline ? (
        <SyncIndicator
          state="offline"
          label="Offline, 2 pending"
          offlineLabel="Offline"
          panelTitle="Sync"
          emptyLabel="Everything is up to date."
          retryLabel="Retry"
        />
      ) : (
        <SyncIndicator
          label="Synced"
          panelTitle="Sync"
          emptyLabel="Everything is up to date."
          retryLabel="Retry"
        />
      )}
      <NotificationBell
        href="#notifications"
        count={unread}
        label={unread ? `Notifications, ${unread} unread` : 'Notifications'}
        locale="en-US"
      />
      <CoinCounter balance={120} label="120 coins" locale="en-US" />
      <AccountMenu
        label="Account of Ana Torres"
        name="Ana Torres"
        email="ana@example.com"
        links={[
          { icon: UserRound, label: 'My profile', link: <RouterLink to="#profile" /> },
          { icon: Settings, label: 'Settings', link: <RouterLink to="#settings" /> },
        ]}
        signOut={{ label: 'Sign out', onSelect: fn() }}
      />
    </>
  );
}

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/AppHeader',
  component: AppHeader,
  tags: ['beta'],
  args: {
    heading: 'Week 51',
    subheading: '15 to 21 December',
    productName: 'Mi Kairo',
    layout: 'mobile',
    children: controls(),
  },
  argTypes: { children: { control: false }, timer: { control: false } },
  decorators: [deviceFrame('w-full max-w-90', { height: 'auto' })],
} satisfies Meta<typeof AppHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Desktop: Story = {
  tags: ['!dev'],
  args: { layout: 'desktop' },
  parameters: { desktop: true },
};
export const Offline: Story = { tags: ['!dev'], args: { children: controls({ offline: true }) } };
export const NothingUnread: Story = { tags: ['!dev'], args: { children: controls({ unread: 0 }) } };
export const WithoutDates: Story = { tags: ['!dev'], args: { subheading: undefined } };
export const NoRoomForTheWeek: Story = {
  tags: ['!dev'],
  args: {
    heading: 'Week 53',
    children: (
      <>
        <StreakFlame count={4} unit="months" unitLabel="4 mo." label="4 months" locale="en-US" />
        {controls({ unread: 14, offline: true })}
      </>
    ),
  },
};
export const DesktopWithTimer: Story = {
  tags: ['!dev'],
  args: {
    layout: 'desktop',
    timer: (
      <MiniTimer
        href="#session"
        layout="header"
        habit="Read"
        phase="focus"
        phaseLabel="Focus"
        time={1085}
        timeLabel="18 minutes 5 seconds left"
        rounding="ceil"
        locale="en"
        pauseLabel="Pause"
        resumeLabel="Resume"
        onPause={() => undefined}
        onResume={() => undefined}
      />
    ),
  },
  parameters: { desktop: true },
};
