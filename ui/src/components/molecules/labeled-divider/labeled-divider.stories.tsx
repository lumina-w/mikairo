import type { Meta, StoryObj } from '@storybook/react-vite';
import { LabeledDivider } from '@/components/molecules/labeled-divider';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/LabeledDivider',
  component: LabeledDivider,
  tags: ['beta'],
  args: { label: 'or' },
  decorators: [
    (Story) => (
      <div className="w-full max-w-72">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof LabeledDivider>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Spanish: Story = {
  tags: ['!dev'],
  args: { label: 'o' },
};
export const LongerLabel: Story = {
  tags: ['!dev'],
  args: { label: 'or continue with' },
};
