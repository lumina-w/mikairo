import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import {
  MultiSelectField,
  type MultiSelectFieldOption,
} from '@/components/molecules/multi-select-field';

const areas: MultiSelectFieldOption[] = [
  { value: 'health', label: 'Health', color: 'green' },
  { value: 'work', label: 'Work', color: 'indigo' },
  { value: 'money', label: 'Money', color: 'amber' },
  { value: 'home', label: 'Home', color: 'cyan' },
];

const habits: MultiSelectFieldOption[] = [
  'Drink water',
  'Morning stretch',
  'Meditation',
  'Read before bed',
  'Run 5 km',
  'Sleep eight hours',
  'Strength training',
  'Walk after lunch',
].map((label) => ({ value: label, label }));

// A field is as wide as its column. Typed on its own: inferred inline, the unions of the props
// collapse the story args to never.
const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-72">
    <Story />
  </div>
);
// The open list floats below the field, so these previews reserve its room.
const withRoom: Decorator = (Story) => (
  <div className="w-full max-w-72 pb-64">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/MultiSelectField',
  component: MultiSelectField,
  tags: ['beta'],
  args: {
    allLabel: 'All',
    countLabel: (count: number) => `${count} areas`,
    label: 'Area',
    options: areas,
  },
  argTypes: {
    countLabel: { control: false },
    defaultValue: { control: false },
    options: { control: false },
    value: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof MultiSelectField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const One: Story = { tags: ['!dev'], args: { defaultValue: ['work'] } };
export const Several: Story = { tags: ['!dev'], args: { defaultValue: ['health', 'work'] } };
export const Labels: Story = {
  tags: ['!dev'],
  args: { countLabel: undefined, defaultValue: ['health', 'work'] },
};
export const Open: Story = {
  tags: ['!dev'],
  args: { defaultOpen: true, defaultValue: ['health', 'work'] },
  decorators: [withRoom],
};
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['[role=combobox]'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['[role=combobox]'] } },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Choose a type first' },
};
export const DisabledOption: Story = {
  tags: ['!dev'],
  args: {
    defaultOpen: true,
    options: [
      ...areas.slice(0, 2),
      { value: 'money', label: 'Money', disabled: true, disabledReason: 'Not available yet' },
    ],
  },
  decorators: [withRoom],
};

/** The text field of a form, in place of the all row and the count of a filter. */
const search = {
  allLabel: undefined,
  countLabel: undefined,
  label: 'Habits',
  options: habits,
  searchable: true,
  searchLabels: {
    chosen: 'Chosen habits',
    empty: 'No habit matches',
    placeholder: 'Search a habit',
    remove: (label: string) => `Remove ${label}`,
    results: (count: number) => `${String(count)} habits`,
  },
} as const;
export const Searchable: Story = {
  tags: ['!dev'],
  args: { ...search, defaultValue: ['Drink water', 'Run 5 km'] },
};
export const SearchableOpen: Story = {
  tags: ['!dev'],
  args: { ...search, defaultOpen: true, defaultValue: ['Drink water'] },
  decorators: [withRoom],
};
