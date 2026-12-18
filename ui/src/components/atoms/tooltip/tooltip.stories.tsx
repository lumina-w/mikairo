import type { Meta, StoryObj } from '@storybook/react-vite';
import { Save } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Tooltip } from '@/components/atoms/tooltip';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Tooltip',
  component: Tooltip,
  tags: ['beta'],
  args: {
    content: 'Fill in every field first',
    defaultOpen: true,
    children: (
      <Button icon={Save} disabled disabledReason="">
        Save changes
      </Button>
    ),
  },
  argTypes: { children: { control: false } },
  decorators: [
    (Story) => (
      <div className="flex justify-center px-4 py-12">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Bottom: Story = { tags: ['!dev'], args: { side: 'bottom' } };
export const Closed: Story = { tags: ['!dev'], args: { defaultOpen: false } };
