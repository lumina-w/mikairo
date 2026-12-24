import * as RadioGroup from '@radix-ui/react-radio-group';
import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Radio } from '@/components/atoms/radio';

// A radio only works inside a radio group, here one named by the question it answers. Typed on
// its own: inferred inline, the union of Radio's props collapses the story args to never.
const inGroup: Decorator = (Story, { parameters }) => (
  <div className="flex justify-center">
    <RadioGroup.Root
      aria-label="What do you want to do?"
      value={(parameters as { checked?: boolean }).checked ? 'build' : ''}
    >
      <Story />
    </RadioGroup.Root>
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Radio',
  component: Radio,
  tags: ['beta'],
  args: { 'aria-label': 'Build habits', value: 'build' },
  decorators: [inGroup],
} satisfies Meta<typeof Radio>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Checked: Story = { tags: ['!dev'], parameters: { checked: true } };
export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { checked: true, pseudo: { focusVisible: ['button'] } },
};
export const Invalid: Story = { tags: ['!dev'], args: { invalid: true } };
export const InvalidChecked: Story = {
  tags: ['!dev'],
  args: { invalid: true },
  parameters: { checked: true },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Answer the previous question first' },
};
export const DisabledChecked: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Fixed once you continue' },
  parameters: { checked: true },
};
