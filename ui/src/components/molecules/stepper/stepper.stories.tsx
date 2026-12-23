import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stepper } from '@/components/molecules/stepper';

const labels = {
  decrease: 'Subtract 250 ml',
  increase: 'Add 250 ml',
  minimumReached: 'It cannot go below 0',
  maximumReached: '3000 ml is the most you can log',
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/Stepper',
  component: Stepper,
  tags: ['beta'],
  args: {
    'aria-label': 'Drink water',
    labels,
    step: 250,
    max: 3000,
    defaultValue: 750,
    unit: 'ml',
    locale: 'en',
  },
  argTypes: { labels: { control: false }, valueText: { control: false } },
} satisfies Meta<typeof Stepper>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };

export const Decimals: Story = {
  tags: ['!dev'],
  args: {
    'aria-label': 'Minimum',
    labels: {
      decrease: 'Subtract 0.25 L',
      increase: 'Add 0.25 L',
      minimumReached: 'It cannot go below 0.25 L',
      maximumReached: '5 L is the most you can set',
    },
    step: 0.25,
    min: 0.25,
    max: 5,
    defaultValue: 1.5,
    unit: 'L',
    size: 'lg',
  },
};
export const SpanishDecimals: Story = {
  name: 'Spanish decimals',
  tags: ['!dev'],
  args: { ...Decimals.args, 'aria-label': 'Mínimo', locale: 'es-CO' },
};
export const WithoutUnit: Story = {
  name: 'Without unit',
  tags: ['!dev'],
  args: {
    'aria-label': 'Times',
    labels: {
      decrease: 'One time less',
      increase: 'One time more',
      minimumReached: 'It takes at least once',
      maximumReached: '10 times is the most',
    },
    step: 1,
    min: 1,
    max: 10,
    defaultValue: 3,
    unit: undefined,
  },
};
export const FullWidth: Story = {
  name: 'Full width',
  tags: ['!dev'],
  args: { ...Decimals.args, className: 'w-full' },
  decorators: [(Story) => <div className="w-full max-w-72">{Story()}</div>],
};

export const AtMinimum: Story = { tags: ['!dev'], args: { defaultValue: 0 } };
export const AtMaximum: Story = { tags: ['!dev'], args: { defaultValue: 3000 } };
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['[role="group"]', 'button[aria-label="Add 250 ml"]'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['input'] } },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Logs of past weeks cannot change' },
};
