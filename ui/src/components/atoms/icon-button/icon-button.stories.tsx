import type { Meta, StoryObj } from '@storybook/react-vite';
import { Bell, Eye, EyeOff, Trash2, X } from 'lucide-react';
import { IconButton } from '@/components/atoms/icon-button';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/IconButton',
  component: IconButton,
  tags: ['beta'],
  args: { icon: X, 'aria-label': 'Close' },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof IconButton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Secondary: Story = {
  tags: ['!dev'],
  args: { variant: 'secondary', icon: Bell, 'aria-label': 'Reminders' },
};
export const Toast: Story = {
  tags: ['!dev'],
  args: { variant: 'toast', 'aria-label': 'Close' },
  decorators: [
    (Story) => (
      <div className="w-fit rounded-card bg-toast-bg p-2">
        <Story />
      </div>
    ),
  ],
};

export const Danger: Story = {
  tags: ['!dev'],
  args: { variant: 'danger', icon: Trash2, 'aria-label': 'Delete the value' },
};
export const DangerHover: Story = {
  tags: ['!dev'],
  args: { variant: 'danger', icon: Trash2, 'aria-label': 'Delete the value' },
  parameters: { pseudo: { hover: ['button'] } },
};

export const Field: Story = {
  tags: ['!dev'],
  args: { variant: 'field', icon: Eye, pressedIcon: EyeOff, 'aria-label': 'Show password' },
};
export const FieldPressed: Story = {
  tags: ['!dev'],
  args: { ...Field.args, pressed: true },
};
export const SecondaryPressed: Story = {
  tags: ['!dev'],
  args: { variant: 'secondary', icon: Bell, 'aria-label': 'Reminders', pressed: true },
};
export const Circle: Story = { tags: ['!dev'], args: { shape: 'circle', variant: 'secondary' } };

export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
export const Active: Story = { tags: ['!dev'], parameters: { pseudo: { active: ['button'] } } };
export const Pressed: Story = {
  tags: ['!dev'],
  args: { icon: Eye, 'aria-label': 'Show password', pressed: true },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Nothing to close yet' },
};
export const Loading: Story = {
  tags: ['!dev'],
  args: { loading: true, loadingReason: 'Closing the session' },
};
