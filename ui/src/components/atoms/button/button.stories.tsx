import type { Meta, StoryObj } from '@storybook/react-vite';
import { Plus, Save, Send, Trash2 } from 'lucide-react';
import { Button } from '@/components/atoms/button';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Button',
  component: Button,
  tags: ['beta'],
  args: { children: 'Save changes', icon: Save },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Secondary: Story = {
  tags: ['!dev'],
  args: { variant: 'secondary', icon: Send, children: 'Send link' },
};
export const OpensMenu: Story = {
  tags: ['!dev'],
  args: { variant: 'secondary', icon: undefined, menu: true, children: '2027' },
};
export const Soft: Story = {
  tags: ['!dev'],
  args: { variant: 'soft', icon: Plus, children: 'Add reminder' },
};
export const Ghost: Story = {
  tags: ['!dev'],
  args: { variant: 'ghost', icon: undefined, children: 'Cancel' },
};
export const Danger: Story = {
  tags: ['!dev'],
  args: { variant: 'danger', icon: Trash2, children: 'Delete account' },
};
export const DangerGhost: Story = {
  tags: ['!dev'],
  args: { variant: 'dangerGhost', icon: undefined, children: 'Delete account' },
};

// A toast variant sits on the toast surface, so its preview carries that surface.
export const Toast: Story = {
  tags: ['!dev'],
  args: { variant: 'toast', icon: undefined, size: 'sm', children: 'Undo' },
  decorators: [
    (Story) => (
      <div className="w-fit rounded-card bg-toast-bg p-3">
        <Story />
      </div>
    ),
  ],
};

export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
// A full-width button fills its container, so its preview gives it one to fill.
export const FullWidth: Story = {
  tags: ['!dev'],
  args: { fullWidth: true },
  decorators: [
    (Story) => (
      <div className="w-72">
        <Story />
      </div>
    ),
  ],
};

export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
export const Active: Story = { tags: ['!dev'], parameters: { pseudo: { active: ['button'] } } };
export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Fill in every field first' },
};
export const Loading: Story = {
  tags: ['!dev'],
  args: { loading: true, loadingReason: 'Saving your changes' },
};
