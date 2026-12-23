import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { type HabitPickerItem, HabitPickerList } from '@/components/organisms/habit-picker-list';

const habits: HabitPickerItem[] = [
  { id: 'read', name: 'Lectura', color: 'teal', meta: 'Personal growth · Calendar' },
  { id: 'study', name: 'Estudio autodidacta', color: 'indigo', meta: 'Career · Calendar' },
  { id: 'run', name: 'Correr', color: 'orange', meta: 'Health' },
  { id: 'meditate', name: 'Meditación', color: 'violet', meta: 'Health' },
  {
    id: 'water',
    name: 'Agua',
    color: 'cyan',
    meta: 'Health',
    disabled: true,
    disabledReason: 'Already linked to another goal',
  },
];

// A plain Decorator: inferred from HabitPickerList, its args would be the intersection of both
// modes, which is never.
// With no habits only the legend and one sentence remain: the frame hugs them, and drops its bottom
// padding because the sentence brings its own.
const phoneWidth: Decorator = (Story, { args }) => {
  const empty = Array.isArray(args.habits) && args.habits.length === 0;
  return (
    <div className={empty ? 'w-fit max-w-84 px-2 pt-2' : 'w-full max-w-84 p-2'}>
      <Story />
    </div>
  );
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/HabitPickerList',
  component: HabitPickerList,
  tags: ['beta'],
  args: {
    mode: 'single',
    habits,
    legend: 'Habit for this session',
    emptyLabel: 'No habits yet',
    defaultValue: 'read',
  },
  argTypes: { habits: { control: false } },
  decorators: [phoneWidth],
} satisfies Meta<typeof HabitPickerList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Single: Story = {
  tags: ['!dev'],
  args: { mode: 'single', defaultValue: 'study', legend: 'Link to a calendar series' },
};
export const Multiple: Story = {
  tags: ['!dev'],
  args: {
    mode: 'multiple',
    defaultValue: ['read', 'run'],
    legend: 'Habits of this goal',
  },
};
export const WithSearch: Story = {
  tags: ['!dev'],
  args: {
    mode: 'multiple',
    defaultValue: ['read'],
    legend: 'Habits of this goal',
    searchLabel: 'Search habits',
    searchPlaceholder: 'Reading',
    searchClearLabel: 'Clear search',
    noMatchesLabel: 'No habit matches',
  },
};
export const MaxReached: Story = {
  tags: ['!dev'],
  args: {
    mode: 'multiple',
    defaultValue: ['read', 'run'],
    legend: 'Habits of this goal',
    max: 2,
    maxReachedMessage: 'You can link up to 2 habits',
  },
};
export const Empty: Story = {
  tags: ['!dev'],
  args: { habits: [], defaultValue: undefined, emptyLabel: 'No calendar habits yet' },
};
