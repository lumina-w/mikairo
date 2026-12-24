import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { NumberWithUnit } from '@/components/molecules/number-with-unit';

const errorMessages = {
  valueMissing: 'Fill in this field',
  badInput: 'Enter a number',
  rangeUnderflow: 'Enter at least 1',
  rangeOverflow: 'Enter at most 600',
};

const volumes = [
  { value: 'ml', label: 'ml', description: 'Millilitres' },
  { value: 'l', label: 'L', description: 'Litres' },
];

// A field is as wide as a form column. Typed on its own: inferred inline, the unions of the props
// collapse the story args to never.
const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-80">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/NumberWithUnit',
  component: NumberWithUnit,
  tags: ['beta'],
  args: {
    label: 'Daily goal',
    helper: 'The time that completes the day',
    placeholder: '30',
    unit: 'min',
    min: 1,
    max: 600,
    errorMessages,
    locale: 'en',
  },
  argTypes: { errorMessages: { control: false }, units: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof NumberWithUnit>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const UnitMenu: Story = {
  name: 'Unit menu',
  tags: ['!dev'],
  args: {
    label: 'Daily goal',
    helper: 'How much water completes the day',
    placeholder: '2000',
    unit: undefined,
    units: volumes,
    unitLabel: 'Unit',
    max: 10000,
    defaultValue: 2000,
  },
};
export const Decimal: Story = {
  tags: ['!dev'],
  args: {
    label: 'Daily goal',
    helper: 'How much water completes the day',
    placeholder: '1.5',
    unit: 'L',
    decimals: 2,
    min: 0.25,
    max: 10,
    defaultValue: 1.5,
  },
};
export const SpanishDecimal: Story = {
  name: 'Spanish decimal',
  tags: ['!dev'],
  args: {
    ...Decimal.args,
    label: 'Objetivo diario',
    helper: 'Cuánta agua completa el día',
    placeholder: '1,5',
    locale: 'es-CO',
  },
};

export const Required: Story = { tags: ['!dev'], args: { required: true } };
export const Filled: Story = { tags: ['!dev'], args: { defaultValue: 45 } };
export const Invalid: Story = {
  tags: ['!dev'],
  args: { defaultValue: 900, error: 'Enter at most 600' },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    ...UnitMenu.args,
    disabled: true,
    disabledReason: 'The unit cannot change once the habit has logs',
  },
};
export const ReadOnly: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: 30,
    readOnly: true,
    readOnlyReason: 'The goal comes from the linked plan',
  },
};
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['div:has(> input)'] } },
};
export const Focus: Story = { tags: ['!dev'], parameters: { pseudo: { focusVisible: ['input'] } } };
export const UnitHover: Story = {
  name: 'Unit hover',
  tags: ['!dev'],
  args: { ...UnitMenu.args },
  parameters: { pseudo: { hover: ['button'] } },
};
