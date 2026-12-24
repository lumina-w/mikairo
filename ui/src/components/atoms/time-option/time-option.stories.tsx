import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { TimeOption } from '@/components/atoms/time-option';

// One option in a column as wide as the TimeList's narrowest. Typed on its own: inferred inline,
// the union of TimeOption's props collapses the story args to never.
const inColumn: Decorator = (Story) => (
  <div className="flex justify-center p-4">
    <div className="w-16">
      <Story />
    </div>
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/TimeOption',
  component: TimeOption,
  tags: ['beta'],
  args: { children: '08' },
  decorators: [inColumn],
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
export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Pick a time after 08:00' },
};
export const Period: Story = { tags: ['!dev'], args: { children: 'PM' } };
