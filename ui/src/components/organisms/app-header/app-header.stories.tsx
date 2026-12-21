import type { Meta, StoryObj } from '@storybook/react-vite';
import { CoinCounter } from '@/components/molecules/coin-counter';
import { NotificationBell } from '@/components/molecules/notification-bell';
import { SyncIndicator } from '@/components/molecules/sync-indicator';
import { AppHeader } from '@/components/organisms/app-header';
import { MiniTimer } from '@/components/organisms/mini-timer';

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
  decorators: [
    (Story) => (
      <div className="w-90">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof AppHeader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Desktop: Story = {
  tags: ['!dev'],
  args: { layout: 'desktop' },
  decorators: [
    (Story) => (
      <div data-desktop-preview="" className="w-180">
        <Story />
      </div>
    ),
  ],
};
export const Offline: Story = { tags: ['!dev'], args: { children: controls({ offline: true }) } };
export const NothingUnread: Story = { tags: ['!dev'], args: { children: controls({ unread: 0 }) } };
export const WithoutDates: Story = { tags: ['!dev'], args: { subheading: undefined } };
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
  decorators: [
    (Story) => (
      <div data-desktop-preview="" className="w-240">
        <Story />
      </div>
    ),
  ],
};
