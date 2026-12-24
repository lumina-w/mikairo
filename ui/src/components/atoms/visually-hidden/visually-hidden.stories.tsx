import type { Meta, StoryObj } from '@storybook/react-vite';
import { Mail } from 'lucide-react';
import { Icon } from '@/components/atoms/icon';
import { VisuallyHidden } from '@/components/atoms/visually-hidden';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/VisuallyHidden',
  component: VisuallyHidden,
  tags: ['beta'],
  args: { children: '3 unread messages' },
  render: (args) => (
    <span className="inline-flex items-center gap-inline text-fg">
      <Icon icon={Mail} />
      <span aria-hidden="true" className="text-style-label">
        3
      </span>
      <VisuallyHidden {...args} />
    </span>
  ),
} satisfies Meta<typeof VisuallyHidden>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
