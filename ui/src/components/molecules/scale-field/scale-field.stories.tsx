import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { ScaleField, type ScaleFieldProps } from '@/components/molecules/scale-field';

// The scale is controlled: the story keeps the selected number, so the preview answers clicks
// like a product would.
function Render(args: ScaleFieldProps) {
  const [value, setValue] = useState(args.value);
  return (
    <div className="w-full max-w-80">
      <ScaleField
        {...args}
        value={value}
        onValueChange={(next) => {
          setValue(next);
          args.onValueChange(next);
        }}
      />
    </div>
  );
}

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/ScaleField',
  component: ScaleField,
  tags: ['beta'],
  args: {
    legend: 'How much experience do you have with habits?',
    name: 'experience',
    labels: { minAnchor: 'No experience', maxAnchor: 'A lot of experience' },
    onValueChange: () => {},
  },
  argTypes: {
    labels: { control: false },
    onValueChange: { control: false },
  },
  render: Render,
} satisfies Meta<typeof ScaleField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Selected: Story = { tags: ['!dev'], args: { value: 7 } };
export const FourColumns: Story = { tags: ['!dev'], args: { columns: 4, min: 1, max: 8 } };
export const WithHint: Story = {
  tags: ['!dev'],
  args: { hint: 'There is no right answer: it only adjusts your first suggestions.' },
};
export const Invalid: Story = {
  tags: ['!dev'],
  args: { required: true, error: 'Choose a number from 1 to 10 to go on.' },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: { value: 4, disabled: true, disabledReason: 'Fixed once your plan is ready' },
};
export const LegendHidden: Story = { tags: ['!dev'], args: { legendHidden: true } };
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button[value="3"]'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  args: { value: 7 },
  parameters: { pseudo: { focusVisible: ['button[aria-checked="true"]'] } },
};
