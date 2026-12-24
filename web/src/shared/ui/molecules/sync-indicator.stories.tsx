import type { Meta, StoryObj } from '@storybook/react-vite';
import { SyncIndicator } from '@/shared/ui/molecules/sync-indicator';

const meta = {
  title: 'Molecules/Sync indicator',
  component: SyncIndicator,
  args: { state: 'synced', online: true, pendingCount: 0 },
} satisfies Meta<typeof SyncIndicator>;
export default meta;
type Story = StoryObj<typeof meta>;

export const States: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      {(['synced', 'syncing', 'pending', 'error'] as const).map((state) => (
        <SyncIndicator key={state} state={state} online pendingCount={2} showLabel />
      ))}
      <SyncIndicator state="pending" online={false} pendingCount={2} showLabel />
    </div>
  ),
};
