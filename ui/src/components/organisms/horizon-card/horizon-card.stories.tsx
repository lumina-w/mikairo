import type { Meta, StoryObj } from '@storybook/react-vite';
import { Archive } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Banner } from '@/components/molecules/banner';
import { HorizonCard } from '@/components/organisms/horizon-card';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/HorizonCard',
  component: HorizonCard,
  tags: ['beta'],
  args: {
    compliance: { text: '84 % of 90 % needed', threshold: 90, value: 84 },
    dates: '1 Dec to 30 Dec',
    detail: 'Day 21 of 30',
    result: 'open',
    resultLabel: 'In progress',
    title: '30 day horizon',
  },
  argTypes: { offer: { control: false } },
  decorators: [
    (Story) => (
      <div className="w-full max-w-120">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof HorizonCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Approved: Story = {
  tags: ['!dev'],
  args: {
    compliance: { text: '93 % of 90 % needed', threshold: 90, value: 93 },
    detail: 'Closed on 30 Dec',
    offer: (
      <Banner
        action={
          <Button icon={Archive} size="sm" variant="secondary">
            Archive habit
          </Button>
        }
        dismissLabel="Keep it active"
        onDismiss={() => undefined}
        title="You made it a habit"
        tone="success"
      >
        Archive it to keep Today light, or keep logging it.
      </Banner>
    ),
    result: 'approved',
    resultLabel: 'Approved',
  },
};

export const Failed: Story = {
  tags: ['!dev'],
  args: {
    compliance: { text: '72 % of 90 % needed', threshold: 90, value: 72 },
    detail: 'Closed on 30 Dec. A new horizon started on 31 Dec.',
    result: 'failed',
    resultLabel: 'Failed',
  },
};

export const Dropped: Story = {
  tags: ['!dev'],
  args: {
    compliance: undefined,
    dates: '1 Dec to 18 Dec',
    detail: 'Cut short when the habit moved to another goal',
    result: 'dropped',
    resultLabel: 'Dropped',
    title: 'Goal horizon',
  },
};
