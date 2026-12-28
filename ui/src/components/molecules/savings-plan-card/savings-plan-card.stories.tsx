import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Plus } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { SavingsPlanCard } from '@/components/molecules/savings-plan-card';

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-100">
    <Story />
  </div>
);

const add = (
  <Button size="sm" variant="secondary" icon={Plus}>
    Contribute
  </Button>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/SavingsPlanCard',
  component: SavingsPlanCard,
  tags: ['beta'],
  args: {
    name: 'Guitar',
    figure: '$400,000 of $2,400,000',
    progress: 17,
    contribution: 'This month: $200,000',
    note: 'At this pace, ready on 15 December',
    state: 'on_time',
    stateLabel: 'On time',
    link: <a href="#plan">Guitar</a>,
  },
  argTypes: { action: { control: false }, link: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof SavingsPlanCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Ahead: Story = {
  tags: ['!dev'],
  args: {
    state: 'ahead',
    stateLabel: '$300,000 ahead',
    figure: '$700,000 of $2,400,000',
    progress: 29,
    contribution: 'This month: done. The next one: $170,000',
  },
};

export const Behind: Story = {
  tags: ['!dev'],
  args: {
    state: 'behind',
    stateLabel: '$200,000 behind',
    figure: '$0 of $2,400,000',
    progress: 0,
    contribution: 'This month: $219,000',
    note: undefined,
  },
};

export const NotStarted: Story = {
  tags: ['!dev'],
  args: {
    state: 'not_started',
    stateLabel: 'Starts on 1 January',
    figure: '$0 of $2,400,000',
    progress: 0,
    contribution: 'From January: $200,000 a month',
    note: undefined,
  },
};

export const Complete: Story = {
  tags: ['!dev'],
  args: {
    state: 'complete',
    stateLabel: 'Complete',
    figure: '$2,400,000 of $2,400,000',
    progress: 100,
    contribution: undefined,
    note: undefined,
  },
};

export const Overdue: Story = {
  tags: ['!dev'],
  args: {
    state: 'overdue',
    stateLabel: 'Past its date',
    figure: '$2,000,000 of $2,400,000',
    progress: 83,
    contribution: '$400,000 missing',
    note: undefined,
  },
};

export const WithAction: Story = { tags: ['!dev'], args: { action: add } };

export const LongName: Story = {
  tags: ['!dev'],
  args: {
    name: 'Down payment of the apartment downtown',
    link: <a href="#plan">Down payment of the apartment downtown</a>,
    figure: '$12,400,000 of $120,000,000',
    state: 'behind',
    stateLabel: '$10,200,000 behind',
    action: add,
  },
};

export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: true } } };

export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['a'], focusWithin: true } },
};

export const InList: Story = {
  tags: ['!dev'],
  render: (args) => (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      <SavingsPlanCard {...args} as="li" />
      <SavingsPlanCard
        {...args}
        as="li"
        name="Guitar case"
        link={<a href="#case">Guitar case</a>}
        figure="$90,000 of $300,000"
        progress={30}
      />
    </ul>
  ),
};
