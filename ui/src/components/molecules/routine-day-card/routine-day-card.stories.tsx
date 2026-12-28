import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Plus } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { RoutineDayCard, type RoutineDayCardList } from '@/components/molecules/routine-day-card';

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-100">
    <Story />
  </div>
);

const legs: RoutineDayCardList = {
  id: 'legs',
  name: 'Legs',
  habit: 'Go to the gym',
  color: 'green',
  countLabel: '2 of 6',
};
const meals: RoutineDayCardList = {
  id: 'meals',
  name: 'Meals',
  habit: 'Eat well',
  color: 'indigo',
  countLabel: '0 of 4',
};

const add = (
  <Button size="sm" variant="secondary" icon={Plus}>
    Add a list
  </Button>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/RoutineDayCard',
  component: RoutineDayCard,
  tags: ['beta'],
  args: {
    day: 'Monday',
    emptyLabel: 'Nothing planned',
    lists: [legs, meals],
    onSelect: () => undefined,
  },
  argTypes: { action: { control: false }, lists: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof RoutineDayCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Today: Story = { tags: ['!dev'], args: { todayLabel: 'Today' } };

export const WithAction: Story = { tags: ['!dev'], args: { action: add } };

export const Empty: Story = { tags: ['!dev'], args: { lists: [], action: add } };

export const ReadOnly: Story = { tags: ['!dev'], args: { onSelect: undefined } };

export const LeftBehind: Story = {
  tags: ['!dev'],
  args: { lists: [{ ...legs, note: 'Not in Today' }] },
};

export const LongNames: Story = {
  tags: ['!dev'],
  args: {
    todayLabel: 'Today',
    lists: [
      { ...legs, name: 'Legs, glutes and lower back', habit: 'Go to the gym before work' },
      meals,
    ],
  },
};

export const RowHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button'] } },
};

export const RowFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};

export const InWeek: Story = {
  tags: ['!dev'],
  render: () => (
    <ul className="m-0 flex list-none flex-col gap-3 p-0">
      <RoutineDayCard
        as="li"
        day="Monday"
        emptyLabel="Nothing planned"
        lists={[legs]}
        onSelect={() => undefined}
      />
      <RoutineDayCard as="li" day="Tuesday" emptyLabel="Nothing planned" lists={[]} />
    </ul>
  ),
};
