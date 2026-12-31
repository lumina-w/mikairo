import type { Meta, StoryObj } from '@storybook/react-vite';
import { Coins, Flame, Target, Timer, TriangleAlert } from 'lucide-react';
import { Stack } from '@/components/atoms/stack';
import { KpiCard } from '@/components/molecules/kpi-card';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/KpiCard',
  component: KpiCard,
  tags: ['beta'],
  args: {
    icon: Timer,
    label: 'Focus minutes',
    locale: 'en-US',
    value: 840,
    delta: '14 h · 17 sessions',
  },
  argTypes: { icon: { control: false }, numberFormat: { control: false } },
  decorators: [
    (Story, { parameters }) => (
      <div className={`w-full ${parameters.row ? 'max-w-96' : 'max-w-60'} p-4`}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof KpiCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Improvement: Story = {
  tags: ['!dev'],
  args: {
    icon: Target,
    iconTone: 'action',
    label: 'Overall completion',
    value: 0.78,
    numberFormat: { style: 'percent' },
    delta: '+6 pts vs. week 44',
    deltaTone: 'improvement',
  },
};
export const WithInfo: Story = {
  tags: ['!dev'],
  args: {
    ...Improvement.args,
    info: {
      label: 'How the completion is worked out',
      content: 'What was met, divided by what was due.',
    },
  },
};
export const Risk: Story = {
  tags: ['!dev'],
  args: {
    icon: TriangleAlert,
    iconTone: 'warning',
    label: 'Habits at risk',
    value: 2,
    delta: 'Self-study and Stretching',
    deltaTone: 'risk',
  },
};
export const Streak: Story = {
  tags: ['!dev'],
  args: {
    icon: Flame,
    iconTone: 'streak',
    label: 'Longest streak',
    value: 31,
    numberFormat: { style: 'unit', unit: 'day', unitDisplay: 'long' },
    delta: 'Reading',
  },
};
export const CoinsEarned: Story = {
  tags: ['!dev'],
  args: {
    variant: 'coins',
    icon: Coins,
    label: 'Coins earned',
    value: 86,
    numberFormat: { signDisplay: 'exceptZero' },
    delta: 'Balance: 120',
  },
};
export const WithoutDelta: Story = {
  tags: ['!dev'],
  args: { delta: undefined },
};
export const LongLabel: Story = {
  tags: ['!dev'],
  args: { label: 'Focus minutes in sessions started from the calendar' },
};
export const Spanish: Story = {
  tags: ['!dev'],
  args: {
    ...Improvement.args,
    label: 'Cumplimiento global',
    locale: 'es-CO',
    delta: '+6 pts vs. semana 44',
  },
};

/** The KPI row of the dashboard: two columns on a phone, the coins card across both. */
export const DashboardRow: Story = {
  tags: ['!dev'],
  parameters: { row: true },
  render: (args) => (
    <div className="grid grid-cols-2 gap-2.5">
      <KpiCard {...args} {...Improvement.args} />
      <KpiCard {...args} {...Streak.args} />
      <KpiCard {...args} {...Risk.args} />
      <KpiCard {...args} />
      <KpiCard {...args} {...CoinsEarned.args} className="col-span-2" />
    </div>
  ),
};

/** Two cards of a dialog, half the width each. */
export const EqualShares: Story = {
  tags: ['!dev'],
  parameters: { row: true },
  render: (args) => (
    <Stack direction="horizontal" gap={3}>
      <KpiCard {...args} {...Improvement.args} fill />
      <KpiCard {...args} {...Streak.args} fill />
    </Stack>
  ),
};
