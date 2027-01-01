import type { Meta, StoryObj } from '@storybook/react-vite';
import { StatusControl } from '@/components/atoms/status-control';
import { DetailTable, type DetailTableProps } from '@/components/molecules/detail-table';

/** How each frequency counts in the week, with made-up habits, and all of them added up. */
const frequencies = {
  caption: 'How each habit counts in the week',
  columns: [
    { id: 'what', header: 'Frequency', tone: 'strong', width: 'medium' },
    { id: 'how', header: 'How it counts', tone: 'muted' },
    { id: 'result', header: 'Example', align: 'end', width: 'fit' },
  ],
  rows: [
    {
      id: 'daily',
      cells: { what: 'Every day', how: 'The 7 days of the week are due.', result: '6 of 7 · 86%' },
    },
    {
      id: 'times',
      cells: {
        what: '3 times a week',
        how: '3 times are due, not 7 days.',
        result: '2 of 3 · 67%',
      },
    },
  ],
} satisfies DetailTableProps;

const total = {
  id: 'all',
  cells: { what: 'All together', how: 'What was met over what was due.', result: '8 of 10 · 80%' },
};

type Mark = 'goal-met' | 'min-met' | 'missed' | 'pending';

/** The words of the row name the mark, so it is not read. */
const mark = (status: Mark) => (
  <span aria-hidden="true" className="inline-flex align-middle">
    <StatusControl label="" size="sm" status={status} />
  </span>
);

/** Each mark of the week with a made-up day. */
const marks = {
  caption: 'Read: minimum 10, goal 20 pages',
  showCaption: true,
  columns: [
    { id: 'day', header: 'Day', width: 'narrow' },
    { id: 'example', header: 'Example', width: 'narrow' },
    { id: 'icon', header: 'Icon', align: 'center', lead: true, width: 'fit' },
    { id: 'meaning', header: 'What it means', tone: 'strong', width: 'medium' },
    { id: 'description', header: 'Description', tone: 'muted' },
  ],
  rows: [
    {
      id: 'goal',
      cells: {
        day: 'Monday',
        example: '20 pages',
        icon: mark('goal-met'),
        meaning: 'Goal met',
        description: 'You reached the goal of 20.',
      },
    },
    {
      id: 'missed',
      cells: {
        day: 'Wednesday',
        example: '5 pages',
        icon: mark('missed'),
        meaning: 'Missed',
        description: 'You did not reach the minimum of 10.',
      },
    },
    {
      id: 'pending',
      cells: {
        day: 'Today',
        example: 'Nothing logged',
        icon: mark('pending'),
        meaning: 'Pending',
        description: 'It does not count until the day ends.',
      },
    },
  ],
} satisfies DetailTableProps;

const result = (status: Mark, name: string, count: string) => (
  <span className="inline-flex items-center gap-3">
    {mark(status)}
    <span className="flex flex-col">
      <span className="font-semibold">{name}</span>
      <span className="text-xs text-fg-muted">{count}</span>
    </span>
  </span>
);

/** The habits of a day by their result, each mark once. */
const lists = {
  caption: 'The habits of the day by result',
  size: 'md',
  columns: [
    { id: 'result', header: 'Result', width: 'fit' },
    { id: 'habits', header: 'Habits' },
  ],
  rows: [
    {
      id: 'goal',
      cells: {
        result: result('goal-met', 'Goal met', '3 habits'),
        habits: {
          items: [
            { id: 'read', text: 'Read' },
            { id: 'run', text: 'Run' },
            { id: 'water', text: 'Drink water' },
          ],
        },
      },
    },
    {
      id: 'missed',
      cells: {
        result: result('missed', 'Missed', '1 habit'),
        habits: { items: [{ id: 'sleep', text: 'Sleep before 11' }] },
      },
    },
    {
      id: 'open',
      cells: {
        result: result('pending', 'Still open', '2 habits'),
        habits: {
          items: [
            { id: 'write', text: 'Write', note: 'In progress' },
            { id: 'plan', text: 'Plan the day', note: 'Pending' },
          ],
        },
      },
    },
  ],
} satisfies DetailTableProps;

/** The habits of a day, one result per column, under the category of each. */
const columns = {
  caption: 'The habits of the day, one result per column',
  layout: 'columns',
  size: 'md',
  columns: [
    { id: 'goal', header: 'Goal met', detail: '3 habits', mark: mark('goal-met') },
    { id: 'minimum', header: 'Minimum', detail: '1 habit', mark: mark('min-met') },
    { id: 'missed', header: 'Missed', detail: '1 habit', mark: mark('missed') },
    { id: 'open', header: 'Do not count', detail: '0 habits', mark: mark('pending') },
  ],
  rows: [
    {
      id: 'habits',
      cells: {
        goal: {
          groups: [
            {
              id: 'health',
              label: 'Health',
              items: [
                { id: 'water', text: 'Drink water', note: '2,000 ml', color: 'green' },
                { id: 'run', text: 'Run', note: '30 min', color: 'green' },
              ],
            },
            {
              id: 'education',
              label: 'Education',
              items: [{ id: 'read', text: 'Read', note: '20 pages', color: 'violet' }],
            },
          ],
        },
        minimum: {
          groups: [
            {
              id: 'work',
              label: 'Work',
              items: [{ id: 'plan', text: 'Plan the day', note: 'Protected', color: 'indigo' }],
            },
          ],
        },
        missed: {
          groups: [
            {
              id: 'health',
              label: 'Health',
              items: [
                { id: 'sleep', text: 'Sleep before 11', note: 'Over the limit', color: 'green' },
              ],
            },
          ],
        },
        open: <span className="text-fg-muted">None</span>,
      },
    },
  ],
} satisfies DetailTableProps;

const nothing = () => undefined;

/** The same habits, each met one a button that opens its detail. */
const actions = {
  ...columns,
  caption: 'The habits of the day, each opens its detail',
  rows: columns.rows.map((row) => ({
    ...row,
    cells: {
      ...row.cells,
      goal: {
        groups: row.cells.goal.groups.map((group) => ({
          ...group,
          items: group.items.map((item) => ({ ...item, onSelect: nothing })),
        })),
      },
    },
  })),
} satisfies DetailTableProps;

const narrow: Meta['decorators'] = [
  (Story) => (
    <div className="w-80 max-w-full">
      <Story />
    </div>
  ),
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/DetailTable',
  component: DetailTable,
  tags: ['beta'],
  args: frequencies,
  argTypes: {
    columns: { control: false },
    rows: { control: false },
    total: { control: false },
  },
} satisfies Meta<typeof DetailTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithTotal: Story = { tags: ['!dev'], args: { total } };

export const WithMarks: Story = { tags: ['!dev'], args: marks };

export const WithLists: Story = { tags: ['!dev'], args: lists };

export const WithColumns: Story = { tags: ['!dev'], args: columns };

export const WithActions: Story = { tags: ['!dev'], args: actions };

export const Narrow: Story = { tags: ['!dev'], args: { total }, decorators: narrow };

export const NarrowMarks: Story = { tags: ['!dev'], args: marks, decorators: narrow };

export const NarrowLists: Story = { tags: ['!dev'], args: lists, decorators: narrow };

export const NarrowColumns: Story = { tags: ['!dev'], args: columns, decorators: narrow };
