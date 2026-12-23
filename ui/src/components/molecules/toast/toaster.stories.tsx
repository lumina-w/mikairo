import type { Meta, StoryObj } from '@storybook/react-vite';
import { Toaster } from '@/components/molecules/toast';

// The Toaster is documented on the Toast page, so none of its stories is listed in the sidebar.
// Each preview shows its own looping toast (`preview`); a product raises toasts with `toast()`.
const meta = {
  title: 'Molecules/Toaster',
  component: Toaster,
  tags: ['beta', '!dev'],
  args: { label: 'Notifications', preview: { message: 'Habit saved' } },
  argTypes: { preview: { control: false } },
  decorators: [
    (Story) => (
      <div className="relative h-56 w-full max-w-80">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Toaster>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Info: Story = {
  args: { preview: { message: 'Verification email sent', tone: 'info' } },
};
export const WithUndo: Story = {
  args: {
    preview: { message: 'Habit archived', undoLabel: 'Undo', onUndo: () => undefined },
    dismissLabel: 'Close',
  },
};
export const AboveBottomNav: Story = {
  args: { placement: 'bottomNav' },
};
export const AboveMiniTimer: Story = {
  args: { placement: 'miniTimer' },
};
export const WithClose: Story = {
  args: { dismissLabel: 'Close' },
};
export const Wrapping: Story = {
  args: {
    preview: { message: 'Your habit was saved and shows on Today from tomorrow morning' },
  },
};
export const Empty: Story = {
  args: { preview: undefined },
};
