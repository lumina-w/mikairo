import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { CalendarRange, CircleCheck, Flag, Hourglass, ListChecks, Wallet } from 'lucide-react';
import {
  ObjectivePlanCard,
  type ObjectivePlanCardGroup,
} from '@/components/organisms/objective-plan-card';

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-100">
    <Story />
  </div>
);

const open = { icon: Hourglass, label: 'Open', tone: 'info' as const };
const tasks = {
  id: 'tasks',
  icon: ListChecks,
  label: 'Tasks',
  detail: '3 of 5 done',
  link: <a href="#tasks">{null}</a>,
};
const quarter: ObjectivePlanCardGroup = {
  id: 'first',
  period: 'First quarter',
  expected: '$600,000',
  status: open,
  lines: [
    {
      id: 'goal',
      icon: Flag,
      label: 'Buy the case',
      detail: 'Goal, 40% done',
      link: <a href="#goal">{null}</a>,
    },
    tasks,
    {
      id: 'routine',
      icon: CalendarRange,
      label: 'Weekly routine',
      detail: '2 lists',
      link: <a href="#routine">{null}</a>,
    },
  ],
};
const savings: ObjectivePlanCardGroup = {
  id: 'savings',
  lines: [
    {
      id: 'savings',
      icon: Wallet,
      label: 'Savings',
      detail: 'This month: $200,000',
      link: <a href="#savings">{null}</a>,
    },
  ],
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/ObjectivePlanCard',
  component: ObjectivePlanCard,
  tags: ['beta'],
  args: {
    title: 'Buy a guitar',
    area: { color: 'orange', name: 'Leisure' },
    progressText: '25% done, 11% expected',
    link: <a href="#objective">Buy a guitar</a>,
    groups: [quarter, savings],
  },
  argTypes: { groups: { control: false }, link: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof ObjectivePlanCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithAlert: Story = {
  tags: ['!dev'],
  args: { groups: [{ ...quarter, lines: [{ ...tasks, alert: '2 late' }] }] },
};

export const NothingPlanned: Story = {
  tags: ['!dev'],
  args: { groups: [{ ...quarter, lines: [], emptyLabel: 'Nothing planned yet' }] },
};

export const Closed: Story = {
  tags: ['!dev'],
  args: {
    groups: [
      {
        ...quarter,
        status: { icon: CircleCheck, label: 'Reached', tone: 'success' },
        lines: [{ ...tasks, detail: '5 of 5 done' }],
      },
    ],
  },
};

export const TwoCheckpoints: Story = {
  tags: ['!dev'],
  args: {
    groups: [
      { ...quarter, lines: [tasks] },
      {
        id: 'half',
        period: 'First half-year',
        expected: '$1,200,000',
        status: open,
        lines: [],
        emptyLabel: 'Nothing planned yet',
      },
    ],
  },
};

export const LongTitle: Story = {
  tags: ['!dev'],
  args: {
    title: 'Travel with my friends to the coffee region',
    link: <a href="#objective">Travel with my friends to the coffee region</a>,
    groups: [
      {
        ...quarter,
        expected: 'The tickets are bought and everyone paid their part of the house',
        lines: [{ ...tasks, alert: '12 late' }],
      },
    ],
  },
};

export const RowHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['li a'] } },
};

export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['a'] } },
};

export const InList: Story = {
  tags: ['!dev'],
  render: (args) => (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      <ObjectivePlanCard {...args} as="li" groups={[quarter]} />
      <ObjectivePlanCard
        {...args}
        as="li"
        title="Read more"
        link={<a href="#read">Read more</a>}
        groups={[savings]}
      />
    </ul>
  ),
};
