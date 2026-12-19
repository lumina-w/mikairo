import type { Meta, StoryObj } from '@storybook/react-vite';
import { Toaster } from '@/components/organisms/toaster';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// Each preview shows its own looping toast (`preview`); a product raises toasts with `toast()`.
const meta = {
  title: 'Organisms/Toaster',
  component: Toaster,
  tags: ['beta'],
  args: { label: 'Notifications', preview: { message: 'Habit saved' } },
  argTypes: { preview: { control: false } },
  decorators: [
    (Story) => (
      <div className="relative h-56 w-80">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Toaster>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Info: Story = {
  tags: ['!dev'],
  args: { preview: { message: 'Verification email sent', tone: 'info' } },
};
export const WithUndo: Story = {
  tags: ['!dev'],
  args: {
    preview: { message: 'Habit archived', undoLabel: 'Undo', onUndo: () => undefined },
    dismissLabel: 'Close',
  },
};
export const AboveBottomNav: Story = {
  tags: ['!dev'],
  args: { placement: 'bottomNav' },
};
export const AboveMiniTimer: Story = {
  tags: ['!dev'],
  args: { placement: 'miniTimer' },
};
export const WithClose: Story = {
  tags: ['!dev'],
  args: { dismissLabel: 'Close' },
};
export const Wrapping: Story = {
  tags: ['!dev'],
  args: {
    preview: { message: 'Your habit was saved and shows on Today from tomorrow morning' },
  },
};
export const Empty: Story = {
  tags: ['!dev'],
  args: { preview: undefined },
};
