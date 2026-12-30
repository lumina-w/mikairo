import type { Meta, StoryObj } from '@storybook/react-vite';
import { FilterSheet, type FilterSheetFilter } from '@/components/organisms/filter-sheet';

const reportFilters: FilterSheetFilter[] = [
  {
    id: 'kind',
    label: 'Type',
    allLabel: 'All',
    options: [
      { value: 'build', label: 'Build' },
      { value: 'quit', label: 'Quit' },
    ],
  },
  {
    id: 'result',
    label: 'Result',
    allLabel: 'All',
    options: [
      { value: 'approved', label: 'Approved' },
      { value: 'failed', label: 'Failed' },
    ],
  },
  {
    id: 'area',
    label: 'Area',
    selectionMode: 'multiple',
    outlined: true,
    options: [
      { value: 'health', label: 'Health', color: 'teal' },
      { value: 'mind', label: 'Mind', color: 'violet' },
      { value: 'work', label: 'Work', color: 'amber' },
    ],
  },
  {
    id: 'label',
    label: 'Label',
    selectionMode: 'multiple',
    options: [
      { value: 'morning', label: 'Morning' },
      { value: 'evening', label: 'Evening' },
    ],
  },
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews render the card in place (`inline`): several modal sheets cannot share one page.
const meta = {
  title: 'Organisms/FilterSheet',
  component: FilterSheet,
  tags: ['beta'],
  args: {
    open: true,
    inline: 'sheet',
    title: 'Filters',
    description: 'Every section recomputes for the group you form.',
    closeLabel: 'Close',
    clearLabel: 'Clear all',
    applyLabel: 'Show results',
    filters: reportFilters,
    onApply: () => undefined,
    onClose: () => undefined,
  },
  argTypes: {
    defaultValue: { control: false },
    filters: { control: false },
    value: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="w-full p-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FilterSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Chosen: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: { kind: ['build'], area: ['health', 'mind'] },
    applyLabel: 'Show 4 habits',
  },
};

export const Modal: Story = { tags: ['!dev'], args: { inline: 'modal' } };

export const ModalChosen: Story = {
  tags: ['!dev'],
  args: {
    inline: 'modal',
    defaultValue: { result: ['failed'], label: ['morning'] },
    applyLabel: 'Show 2 habits',
  },
};

export const DependentFilter: Story = {
  tags: ['!dev'],
  args: {
    description: undefined,
    filters: [
      {
        id: 'category',
        label: 'Category',
        allLabel: 'All',
        options: [
          { value: 'sport', label: 'Sport' },
          { value: 'food', label: 'Food' },
        ],
      },
      {
        id: 'subcategory',
        label: 'Subcategory',
        allLabel: 'All',
        disabledReason: 'Choose a category first',
        options: [
          { value: 'running', label: 'Running' },
          { value: 'gym', label: 'Gym' },
        ],
      },
    ],
  },
};

const count = (noun: string) => (total: number) => `${total} ${noun}`;

const todayFilters: FilterSheetFilter[] = [
  {
    id: 'type',
    label: 'Type',
    allLabel: 'All',
    countLabel: count('types'),
    options: [
      { value: 'calendar', label: 'Calendar' },
      { value: 'free', label: 'Free' },
    ],
  },
  {
    id: 'area',
    label: 'Area',
    allLabel: 'All',
    countLabel: count('areas'),
    options: [
      { value: 'health', label: 'Health', color: 'teal' },
      { value: 'mind', label: 'Mind', color: 'violet' },
      { value: 'work', label: 'Work', color: 'amber' },
    ],
  },
  {
    id: 'status',
    label: 'Status',
    allLabel: 'All',
    countLabel: count('statuses'),
    options: [
      { value: 'pending', label: 'To do' },
      { value: 'met', label: 'Met' },
    ],
  },
];

export const Dropdowns: Story = {
  tags: ['!dev'],
  args: {
    inline: 'modal',
    layout: 'dropdowns',
    description: undefined,
    filters: todayFilters,
    defaultValue: { area: ['health', 'work'], status: ['pending'] },
  },
};

export const DropdownsSheet: Story = {
  tags: ['!dev'],
  args: { ...Dropdowns.args, inline: 'sheet' },
};

export const Organize: Story = {
  tags: ['!dev'],
  args: {
    ...Dropdowns.args,
    title: 'Filter and organize',
    organize: [
      {
        id: 'group',
        label: 'Group by',
        options: [
          { value: 'area', label: 'Area' },
          { value: 'none', label: 'No groups' },
        ],
      },
      {
        id: 'sort',
        label: 'Sort by',
        options: [
          { value: 'name', label: 'Name' },
          { value: 'streak', label: 'Streak' },
        ],
      },
    ],
  },
};
