import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { TreePicker, type TreePickerArea } from '@/components/organisms/tree-picker';

const areas: TreePickerArea[] = [
  {
    key: 'health',
    name: 'Health',
    description: 'Body, rest, food and movement.',
    categories: [
      {
        key: 'movement',
        name: 'Movement',
        subcategories: [
          { id: 'walk', name: 'Walk', polarity: 'build', keywords: ['steps', 'stroll'] },
          { id: 'run', name: 'Run', polarity: 'build', keywords: ['jogging', 'cardio'] },
          { id: 'stretch', name: 'Stretch', polarity: 'build' },
          { id: 'climbing', name: 'Climbing', polarity: 'build', custom: true },
        ],
      },
      {
        key: 'food',
        name: 'Food',
        subcategories: [
          { id: 'water', name: 'Water', polarity: 'build', keywords: ['hydration', 'drink'] },
          { id: 'sugar', name: 'Sugar', polarity: 'quit', keywords: ['sweets', 'soda', 'drink'] },
          { id: 'snacks', name: 'Snacks', polarity: 'quit', custom: true },
        ],
      },
      {
        key: 'rest',
        name: 'Rest',
        subcategories: [
          { id: 'sleep', name: 'Sleep', polarity: 'build', keywords: ['rest', 'bedtime'] },
        ],
      },
    ],
  },
  {
    key: 'mind',
    name: 'Mind',
    description: 'Learning, focus and calm.',
    categories: [
      {
        key: 'learning',
        name: 'Learning',
        subcategories: [
          { id: 'reading', name: 'Reading', polarity: 'build', keywords: ['books', 'pages'] },
        ],
      },
      {
        key: 'screens',
        name: 'Screens',
        subcategories: [{ id: 'social', name: 'Social media', polarity: 'quit' }],
      },
    ],
  },
  {
    key: 'money',
    name: 'Money',
    description: 'Saving, spending and income.',
    categories: [
      {
        key: 'spending',
        name: 'Spending',
        subcategories: [{ id: 'impulse', name: 'Impulse buys', polarity: 'quit' }],
      },
    ],
  },
];

// The empty sentence keeps 12 px of padding under itself, so a story that ends on it gets 12 px on
// top to stay centred; with no areas the frame also hugs the legend and the sentence.
const column: Decorator = (Story, { args }) => (
  <div
    className={
      Array.isArray(args.areas) && args.areas.length === 0
        ? 'w-fit max-w-120 pt-3'
        : 'w-full max-w-120'
    }
  >
    <Story />
  </div>
);

const sentenceRoom: Decorator = (Story) => (
  <div className="pt-3">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/TreePicker',
  component: TreePicker,
  tags: ['beta'],
  args: {
    areas,
    labels: {
      backToAreas: 'Back to areas',
      backToCategories: 'Back to categories',
      build: 'Build',
      other: 'Other',
      quit: 'Quit',
    },
    legend: 'Where does this habit belong?',
    onOther: () => {},
    searchLabel: 'Search the tree',
    searchPlaceholder: 'Water',
    searchClearLabel: 'Clear search',
    searchResultsLabel: (count: number) => (count === 1 ? '1 found' : `${count} found`),
    noMatchesLabel: 'No subcategory matches. Open an area to create your own with Other.',
  },
  decorators: [column],
} satisfies Meta<typeof TreePicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Categories: Story = { tags: ['!dev'], args: { defaultPath: { area: 'health' } } };

export const Subcategories: Story = {
  tags: ['!dev'],
  args: { defaultValue: 'sugar', hint: 'Build or quit is fixed by the subcategory.' },
};

export const Chosen: Story = {
  tags: ['!dev'],
  args: { defaultValue: 'run', defaultPath: { area: 'health' } },
};

export const OtherBlocked: Story = {
  tags: ['!dev'],
  args: {
    defaultPath: { area: 'health', category: 'movement' },
    otherDisabled: true,
    otherDisabledReason: 'You have 30 subcategories of your own. Delete one to create another.',
  },
};

export const WithError: Story = {
  tags: ['!dev'],
  args: {
    defaultPath: { area: 'health', category: 'food' },
    error: 'Choose a subcategory for this habit.',
  },
};

export const Loading: Story = { tags: ['!dev'], args: { loading: true } };

// "drink" is in the name of none: Water and Sugar are found by their keywords.
export const Search: Story = { tags: ['!dev'], args: { defaultQuery: 'drink' } };

export const InParts: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: 'climbing',
    pages: {
      firstPageReason: 'This is the first part',
      lastPageReason: 'This is the last part',
      name: 'Parts of the list',
      nextLabel: 'Next part',
      pageLabel: (page) => `Part ${page}`,
      previousLabel: 'Previous part',
      size: 2,
      status: (page, count) => `Part ${page} of ${count}`,
    },
  },
};

export const InColumns: Story = {
  tags: ['!dev'],
  args: {
    ...InParts.args,
    pages: InParts.args?.pages && { ...InParts.args.pages, columns: 2, size: 4 },
  },
};

export const NoMatches: Story = {
  tags: ['!dev'],
  args: { defaultQuery: 'piano' },
  decorators: [sentenceRoom],
};

export const Empty: Story = {
  tags: ['!dev'],
  args: { areas: [], emptyLabel: 'There are no areas to choose from yet.' },
};
