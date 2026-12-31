import type { Meta, StoryObj } from '@storybook/react-vite';
import { Archive, Trash2, TriangleAlert, UserRoundCheck } from 'lucide-react';
import { ConfirmDialog } from '@/components/organisms/confirm-dialog';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews render the card in place (`inline`): several modal dialogs cannot share one page.
const meta = {
  title: 'Organisms/ConfirmDialog',
  component: ConfirmDialog,
  tags: ['beta'],
  args: {
    open: true,
    inline: true,
    title: 'Your account is scheduled for deletion',
    children: 'It will be deleted for good on 2 January 2027. Until then you can keep it.',
    confirmLabel: 'Restore',
    confirmIcon: UserRoundCheck,
    cancelLabel: 'Sign out',
    closeLabel: 'Close',
    icon: TriangleAlert,
    onCancel: () => undefined,
    onConfirm: () => undefined,
  },
  argTypes: {
    confirmIcon: { control: false },
    icon: { control: false },
    alternative: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="p-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ConfirmDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Phone: Story = { tags: ['!dev'], args: { inline: 'sheet' } };

export const Destructive: Story = {
  tags: ['!dev'],
  args: {
    tone: 'destructive',
    icon: Trash2,
    title: 'Delete this habit?',
    children: 'Its 42 logs are deleted too. This cannot be undone.',
    confirmLabel: 'Delete',
    confirmIcon: Trash2,
    cancelLabel: 'Cancel',
  },
};
export const ThreeActions: Story = {
  tags: ['!dev'],
  args: {
    tone: 'destructive',
    title: 'Delete this habit?',
    children: 'Its 42 logs are deleted too. Archiving keeps them.',
    confirmLabel: 'Delete',
    confirmIcon: Trash2,
    cancelLabel: 'Cancel',
    icon: Trash2,
    alternative: { label: 'Archive instead', icon: Archive, onSelect: () => undefined },
  },
};
export const Loading: Story = {
  tags: ['!dev'],
  args: { loading: true, loadingReason: 'Cancelling the deletion' },
};
