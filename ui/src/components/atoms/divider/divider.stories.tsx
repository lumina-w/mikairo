import type { Meta, StoryObj } from '@storybook/react-vite';
import { Divider } from '@/components/atoms/divider';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Divider',
  component: Divider,
  tags: ['beta'],
  decorators: [
    (Story) => (
      <div className="flex h-12 w-48 items-center justify-center p-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Divider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Vertical: Story = { tags: ['!dev'], args: { orientation: 'vertical' } };
