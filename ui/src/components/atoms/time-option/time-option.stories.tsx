import type { Meta, StoryObj } from '@storybook/react-vite';
import { TimeOption } from '@/components/atoms/time-option';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/TimeOption',
  component: TimeOption,
  tags: ['beta'],
  args: { children: '08' },
  decorators: [
    (Story) => (
      <div className="flex justify-center p-4">
        <div className="w-16">
          <Story />
        </div>
      </div>
    ),
  ],
} satisfies Meta<typeof TimeOption>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
export const Selected: Story = { tags: ['!dev'], args: { selected: true } };
export const SelectedHover: Story = {
  tags: ['!dev'],
  args: { selected: true },
  parameters: { pseudo: { hover: ['button'] } },
};
export const Disabled: Story = { tags: ['!dev'], args: { disabled: true } };
export const Period: Story = { tags: ['!dev'], args: { children: 'PM' } };
