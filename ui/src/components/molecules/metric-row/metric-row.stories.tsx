import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { MetricRow } from '@/components/molecules/metric-row';

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-md">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/MetricRow',
  component: MetricRow,
  tags: ['beta'],
  args: {
    title: 'Weight',
    locale: 'en-US',
    unit: 'kg',
    labels: { start: 'Start', minimum: 'Minimum', target: 'Target' },
    start: 80,
    minimum: 75,
    target: 70,
    value: 76,
    progress: 40,
    progressText: '76 kg, 40% of the way to 70 kg',
    addValueLabel: 'Add value',
    onAddValue: () => undefined,
  },
  argTypes: { labels: { control: false }, numberFormat: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof MetricRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Large: Story = {
  tags: ['!dev'],
  args: { size: 'lg' },
};

export const Savings: Story = {
  tags: ['!dev'],
  args: {
    title: 'Savings',
    unit: undefined,
    numberFormat: { style: 'currency', currency: 'USD', maximumFractionDigits: 0 },
    start: 0,
    minimum: 1500,
    target: 2000,
    value: 1250,
    progress: 62.5,
    progressText: '$1,250, 62% of the way to $2,000',
  },
};

export const Process: Story = {
  tags: ['!dev'],
  args: {
    title: 'Reading compliance',
    description: 'From the habit Read 20 pages',
    unit: undefined,
    numberFormat: { style: 'unit', unit: 'percent' },
    labels: { minimum: 'Minimum', target: 'Target' },
    start: undefined,
    minimum: 60,
    target: 80,
    value: 45,
    progress: 56.25,
    progressText: '45%, 56% of the way to 80%',
    addValueLabel: undefined,
    onAddValue: undefined,
  },
};

export const ProcessFocus: Story = {
  tags: ['!dev'],
  args: {
    title: 'Focus time',
    description: 'From the focus sessions of the goal',
    unit: 'h',
    labels: { minimum: 'Minimum', target: 'Target' },
    start: undefined,
    addValueLabel: undefined,
    onAddValue: undefined,
    minimum: 30,
    target: 40,
    value: 12,
    progress: 30,
    progressText: '12 h, 30% of the way to 40 h',
  },
};

export const MinimumReached: Story = {
  tags: ['!dev'],
  args: {
    value: 74,
    progress: 60,
    progressText: '74 kg, 60% of the way to 70 kg, minimum reached',
    reached: 'minimum',
    reachedLabel: 'Minimum reached',
  },
};

export const TargetReached: Story = {
  tags: ['!dev'],
  args: {
    value: 70,
    progress: 100,
    progressText: '70 kg, target reached',
    reached: 'target',
    reachedLabel: 'Target reached',
  },
};

export const NoValue: Story = {
  tags: ['!dev'],
  args: {
    ...Process.args,
    value: null,
    noValueLabel: 'No value yet',
    progress: 0,
    progressText: 'No value yet',
  },
};

export const AddDisabled: Story = {
  tags: ['!dev'],
  args: { addDisabled: true, addDisabledReason: 'You are offline' },
};

export const Closed: Story = {
  tags: ['!dev'],
  args: {
    addValueLabel: undefined,
    onAddValue: undefined,
    closed: true,
    progressText: '76 kg, 40% of the way to 70 kg, goal closed',
  },
};

export const AddFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
