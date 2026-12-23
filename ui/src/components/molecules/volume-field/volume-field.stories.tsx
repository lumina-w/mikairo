import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { VolumeField } from '@/components/molecules/volume-field';

const errorMessages = {
  valueMissing: 'Fill in this field',
  badInput: 'Enter a number',
  rangeUnderflow: 'Enter at least 50 ml',
  rangeOverflow: 'Enter at most 10 L',
};

/** A form column: the field fills it, up to 320 px. */
const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-80">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/VolumeField',
  component: VolumeField,
  tags: ['beta'],
  args: {
    label: 'Daily target',
    helper: 'How much water completes the day',
    placeholder: '1500',
    labels: { milliliters: 'ml', liters: 'L', litersDescription: '1000 ml', unit: 'Unit' },
    min: 50,
    max: 10000,
    errorMessages,
    locale: 'en',
  },
  argTypes: { errorMessages: { control: false }, labels: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof VolumeField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Milliliters: Story = { tags: ['!dev'], args: { defaultValue: 1500 } };

// 2000 ml is whole litres, so it opens in L and reads 2.
export const Liters: Story = { tags: ['!dev'], args: { defaultValue: 2000 } };

export const Large: Story = { tags: ['!dev'], args: { defaultValue: 1500, size: 'lg' } };

export const SpanishLiters: Story = {
  name: 'Spanish liters',
  tags: ['!dev'],
  args: {
    label: 'Objetivo diario',
    helper: 'Cuánta agua completa el día',
    labels: { milliliters: 'ml', liters: 'L', litersDescription: '1000 ml', unit: 'Unidad' },
    defaultValue: 3000,
    locale: 'es-CO',
  },
};

export const Required: Story = { tags: ['!dev'], args: { required: true } };

export const Invalid: Story = {
  tags: ['!dev'],
  args: { defaultValue: 1500, error: 'The target must be at least the minimum' },
};

export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: 2000,
    disabled: true,
    disabledReason: 'The unit of a habit never changes after it is created',
  },
};
