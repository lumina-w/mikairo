import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { HabitResultRow } from '@/components/molecules/habit-result-row';

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-md">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/HabitResultRow',
  component: HabitResultRow,
  tags: ['beta'],
  args: {
    title: 'Read 20 pages',
    locale: 'en-US',
    unit: 'pages',
    result: 'approved',
    resultLabel: 'Approved',
    compliance: 92.3,
    minimum: { text: 'minimum 90%', value: 90 },
    metText: (met: string, due: string) => `${met} of ${due}`,
    complianceText: (percent: string) => `${percent} compliance`,
    labels: {
      met: 'met',
      atTarget: 'at target',
      total: 'Total',
      average: 'Average',
      bestStreak: 'Best streak',
    },
    figures: { due: 13, met: 12, atTarget: 8, total: 140, average: 10.8, bestStreak: 9 },
  },
  argTypes: {
    complianceText: { control: false },
    figures: { control: false },
    labels: { control: false },
    metText: { control: false },
    minimum: { control: false },
    numberFormat: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof HabitResultRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Time: Story = {
  tags: ['!dev'],
  args: {
    title: 'Meditate',
    color: 'teal',
    description: 'Mind · Calm',
    unit: undefined,
    numberFormat: { style: 'unit', unit: 'minute', unitDisplay: 'short' },
    figures: { due: 7, met: 7, atTarget: 3, total: 95, average: 13.6, bestStreak: 7 },
    compliance: 100,
  },
};

export const ApprovedTarget: Story = {
  tags: ['!dev'],
  args: {
    result: 'approved_target',
    resultLabel: 'Approved at target',
    compliance: 100,
    figures: { due: 7, met: 7, atTarget: 7, total: 160, average: 22.9, bestStreak: 7 },
  },
};

export const Failed: Story = {
  tags: ['!dev'],
  args: {
    result: 'failed',
    resultLabel: 'Failed',
    compliance: 42.9,
    figures: { due: 7, met: 3, atTarget: 1, total: 70, average: 10, bestStreak: 2 },
  },
};

export const InProgress: Story = {
  tags: ['!dev'],
  args: {
    result: 'failed',
    resultLabel: 'In progress',
    period: 'open',
    compliance: 42.9,
    figures: { due: 7, met: 3, atTarget: 1, total: 70, average: 10, bestStreak: 2 },
  },
};

export const FreezeUsed: Story = {
  tags: ['!dev'],
  args: { protectedByFreeze: true, freezeLabel: 'Freeze used' },
};

export const NotEvaluated: Story = {
  tags: ['!dev'],
  args: {
    title: 'Quarterly check-up',
    result: 'not_evaluated',
    resultLabel: 'Not evaluated',
    compliance: undefined,
    complianceText: undefined,
    figures: undefined,
    labels: undefined,
    metText: undefined,
    minimum: undefined,
  },
};

export const OpensDetail: Story = {
  tags: ['!dev'],
  args: { onTitleClick: () => undefined, titleHint: 'See the detail' },
};

export const NotEvaluatedDescribed: Story = {
  tags: ['!dev'],
  args: {
    ...NotEvaluated.args,
    title: 'Dentist visit',
    color: 'rose',
    description: 'Body · Health',
  },
};
