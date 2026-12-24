import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { ShieldCheck } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { PeriodResultRow } from '@/components/molecules/period-result-row';

const frame: Decorator = (Story) => (
  <div className="w-full max-w-120 rounded-card border border-border bg-surface">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/PeriodResultRow',
  component: PeriodResultRow,
  tags: ['beta'],
  args: {
    locale: 'en',
    period: 'Mon 8 Dec',
    state: 'target',
    stateLabel: 'Target',
    streak: { count: 12, label: '12 day streak after this day' },
    total: '2,400 ml',
  },
  decorators: [frame],
} satisfies Meta<typeof PeriodResultRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Partial: Story = {
  tags: ['!dev'],
  args: { state: 'partial', stateLabel: 'Partial', total: '2,100 ml' },
};

export const Minimum: Story = {
  tags: ['!dev'],
  args: { state: 'minimum', stateLabel: 'Minimum', total: '1,500 ml' },
};

export const Failed: Story = {
  tags: ['!dev'],
  args: {
    state: 'failed',
    stateLabel: 'Failed',
    streak: { count: 0, label: 'No streak after this day' },
    total: '600 ml',
  },
};

export const Frozen: Story = {
  tags: ['!dev'],
  args: {
    freezeLabel: 'Freeze used',
    protectedByFreeze: true,
    state: 'failed',
    stateLabel: 'Failed',
    total: '0 ml',
  },
};

export const Week: Story = {
  tags: ['!dev'],
  args: {
    compliance: '4 of 5 days · 80 %',
    period: '1 to 7 Dec',
    state: 'approved',
    stateLabel: 'Approved',
    streak: { count: 6, label: '6 week streak after this week', unit: 'weeks' },
    total: '9,800 ml',
  },
};

export const WeekAtTarget: Story = {
  tags: ['!dev'],
  args: {
    compliance: '5 of 5 days · 100 %',
    period: '24 to 30 Nov',
    state: 'approved_target',
    stateLabel: 'Approved at target',
    streak: undefined,
    total: '12,000 ml',
  },
};

export const WithAction: Story = {
  tags: ['!dev'],
  args: {
    action: (
      <Button variant="secondary" size="sm" icon={ShieldCheck}>
        Protect with a freeze
      </Button>
    ),
    note: 'You can protect it until Wed 10 Dec, 23:59',
    state: 'failed',
    stateLabel: 'Failed',
    streak: { count: 0, label: 'No streak after this day' },
    total: '600 ml',
  },
};
