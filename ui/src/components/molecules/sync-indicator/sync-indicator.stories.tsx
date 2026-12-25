import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { SyncIndicator, type SyncIndicatorItem } from '@/components/molecules/sync-indicator';
import { cn } from '@/lib/cn';

const pending: SyncIndicatorItem[] = [
  { id: 'log-1', title: 'Water, +250 ml', description: 'Logged at 9:12' },
  { id: 'log-2', title: 'Stretching, afternoon', description: 'Logged at 9:20' },
];

// An open panel floats, so its preview reserves the room under the button (288 px wide). Typed on
// its own: inferred inline, the union of SyncIndicator's props collapses the story args to never.
const panelRoom: Decorator = (Story, { args }) => (
  <div className={cn('flex justify-end', args.open === true && 'w-72 pb-64')}>
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/SyncIndicator',
  component: SyncIndicator,
  tags: ['beta'],
  args: {
    label: 'Synced',
    panelTitle: 'Sync',
    description: 'Your logs are saved on this device and on the server.',
    emptyLabel: 'Everything is up to date.',
    retryLabel: 'Retry',
    onRetry: () => undefined,
    reviewLabel: 'Review',
    onReview: () => undefined,
    offlineLabel: 'Offline',
    // Synced draws nothing by default; the previews keep its button so there is something to see.
    showWhenSynced: true,
    // The page does not jump to the panel of an open preview.
    onOpenAutoFocus: (event: Event) => event.preventDefault(),
  },
  argTypes: { items: { control: false } },
  decorators: [panelRoom],
} satisfies Meta<typeof SyncIndicator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Syncing: Story = {
  tags: ['!dev'],
  args: {
    state: 'syncing',
    label: 'Syncing',
    description: 'Sending 2 records to the server.',
    items: pending,
  },
};
export const Pending: Story = {
  tags: ['!dev'],
  args: {
    state: 'pending',
    label: '2 records pending',
    description: 'They are saved on this device and are sent to the server in a moment.',
    items: pending,
  },
};
export const Offline: Story = {
  tags: ['!dev'],
  args: {
    state: 'offline',
    label: 'Offline, 2 records pending',
    description: 'They are saved on this device and sync when you are back online.',
    items: pending,
  },
};
export const ErrorState: Story = {
  tags: ['!dev'],
  args: {
    state: 'error',
    label: 'Sync error',
    description: 'We could not sync 2 records. They are still saved on this device.',
    items: pending,
  },
};

export const SyncedLabel: Story = { tags: ['!dev'], args: { showLabel: true } };
export const SyncingLabel: Story = {
  ...Syncing,
  tags: ['!dev'],
  args: { ...Syncing.args, showLabel: true },
};
export const PendingLabel: Story = {
  ...Pending,
  tags: ['!dev'],
  args: { ...Pending.args, showLabel: true },
};
export const OfflineLabel: Story = {
  ...Offline,
  tags: ['!dev'],
  args: { ...Offline.args, showLabel: true },
};
export const ErrorLabel: Story = {
  ...ErrorState,
  tags: ['!dev'],
  args: { ...ErrorState.args, showLabel: true },
};

// With onOpen the button opens the product's own sync screen and takes none of the panel props of
// the meta, so the story draws it on its own.
export const Trigger: Story = {
  tags: ['!dev'],
  render: () => (
    <SyncIndicator
      state="pending"
      label="2 records pending"
      items={pending}
      onOpen={() => undefined}
    />
  ),
};

export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
export const OpenSynced: Story = { tags: ['!dev'], args: { open: true } };
export const OpenError: Story = {
  tags: ['!dev'],
  args: {
    state: 'error',
    label: 'Sync error',
    description: 'We could not sync 2 records. They are still saved on this device.',
    items: pending,
    open: true,
  },
};
export const OpenOffline: Story = {
  tags: ['!dev'],
  args: {
    state: 'offline',
    label: 'Offline, 2 records pending',
    description: 'They are saved on this device and sync when you are back online.',
    items: pending,
    open: true,
  },
};
