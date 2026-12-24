import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { ServingField } from '@/components/molecules/serving-field';

const column: Decorator = (Story) => (
  <div className="w-full max-w-90">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/ServingField',
  component: ServingField,
  tags: ['beta'],
  args: {
    label: 'Measure in glasses',
    helper: 'Each tap adds one glass, and the minimum and the target count glasses.',
    defaultServing: 250,
    amount: {
      label: 'Glass size',
      helper: 'How much one glass holds',
      placeholder: '250',
      labels: { milliliters: 'ml', liters: 'L', litersDescription: '1000 ml', unit: 'Unit' },
    },
    errorMessages: {
      valueMissing: 'Fill in the glass size',
      badInput: 'Enter a number',
      rangeUnderflow: 'Enter at least 1 ml',
      rangeOverflow: 'Enter at most 2 L',
    },
    max: 2000,
    locale: 'en',
  },
  argTypes: { errorMessages: { control: false }, amount: { control: false } },
  decorators: [column],
} satisfies Meta<typeof ServingField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const On: Story = { tags: ['!dev'], args: { defaultValue: 250 } };

export const Large: Story = { tags: ['!dev'], args: { defaultValue: 330, size: 'lg' } };

export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: 250,
    disabled: true,
    disabledReason: 'The serving of a habit never changes after it is created',
  },
};
