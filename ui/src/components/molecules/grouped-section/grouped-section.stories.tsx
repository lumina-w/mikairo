import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArrowDown, Pencil, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Text } from '@/components/atoms/text';
import { GroupedSection, type GroupedSectionGroup } from '@/components/molecules/grouped-section';
import { ListRow } from '@/components/molecules/list-row';

const item = (title: string) => (
  <Card as="li" key={title} padding="sm" className="list-none">
    <Text as="span" variant="body">
      {title}
    </Text>
  </Card>
);

const groups: GroupedSectionGroup[] = [
  {
    key: 'health',
    label: 'Health',
    color: 'green',
    progress: '1 of 3',
    subgroups: [
      {
        key: 'nutrition',
        heading: { label: 'Nutrition', href: '#nutrition' },
        items: ['Cook at home', 'Drink water'].map(item),
      },
      {
        key: 'physical',
        heading: { label: 'Physical health', href: '#physical-health' },
        items: [item('Run')],
      },
    ],
  },
  {
    key: 'education',
    label: 'Education',
    color: 'violet',
    progress: '2 of 2',
    complete: true,
    subgroups: [
      {
        key: 'self-taught',
        heading: { label: 'Self-taught', href: '#self-taught' },
        items: ['Read', 'Practise English'].map(item),
      },
    ],
  },
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/GroupedSection',
  component: GroupedSection,
  tags: ['beta'],
  args: {
    title: 'Habits to build',
    progress: '3 of 5',
    groups,
    columns: 2,
    collapseAllLabel: 'Collapse all',
    expandAllLabel: 'Expand all',
    completeLabel: 'All done',
  },
  argTypes: { action: { control: false }, empty: { control: false }, groups: { control: false } },
} satisfies Meta<typeof GroupedSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Closed: Story = { tags: ['!dev'], args: { openKeys: [] } };

export const OneOpen: Story = { tags: ['!dev'], args: { openKeys: ['health'] } };

export const Flat: Story = {
  tags: ['!dev'],
  args: {
    title: 'Measurements',
    progress: '1 of 2',
    groups: [
      {
        key: 'health',
        label: 'Health',
        color: 'green',
        progress: '1 of 2',
        subgroups: [{ key: 'all', items: ['Weight', 'Resting pulse'].map(item) }],
      },
    ],
  },
};

export const Ungrouped: Story = {
  tags: ['!dev'],
  args: {
    title: 'Tasks',
    progress: '0 of 2',
    groups: [
      { key: 'all', subgroups: [{ key: 'all', items: ['Book a class', 'Buy strings'].map(item) }] },
    ],
  },
};

export const WithAction: Story = {
  tags: ['!dev'],
  args: {
    action: (
      <Button variant="secondary" size="sm" icon={SlidersHorizontal}>
        Filter
      </Button>
    ),
  },
};

export const Filtered: Story = {
  tags: ['!dev'],
  args: {
    ...WithAction.args,
    filtersLabel: 'Active filters',
    filters: ['Area: Health', 'Status: To do'].map((label) => ({
      key: label,
      label,
      removeLabel: `Remove the filter ${label}`,
      onRemove: () => undefined,
    })),
  },
};

export const WithInfo: Story = {
  tags: ['!dev'],
  args: {
    info: {
      label: 'How this list works',
      content: <Text as="p">Each area opens and closes, with what is late first.</Text>,
    },
  },
};

const quarter = (open: boolean): GroupedSectionGroup => ({
  key: 'money',
  label: 'Money',
  color: 'amber',
  progress: '1 objective · 15%',
  subgroups: [
    {
      key: 'trip',
      heading: { label: 'Travel to the coast', href: '#trip' },
      items: [
        {
          key: 'first',
          row: <ListRow title="First quarter" description="$600,000 of $4,000,000" value="15%" />,
          details: {
            label: 'Months of First quarter',
            ...(open ? { open } : {}),
            items: ['January', 'February', 'March'].map((month) => (
              <ListRow as="li" key={month} title={month} />
            )),
          },
        },
      ],
    },
  ],
});

export const WithDetails: Story = {
  tags: ['!dev'],
  args: { title: 'Objectives of the quarter', progress: '1', columns: 1, groups: [quarter(true)] },
};

export const DetailsClosed: Story = {
  tags: ['!dev'],
  args: { ...WithDetails.args, groups: [quarter(false)] },
};

const plan = (label: string, titles: string[]): GroupedSectionGroup => ({
  key: label,
  label,
  progress: `0 of ${String(titles.length)}`,
  move: {
    label: `Move ${label}`,
    instructions: 'Press the up or down arrow key to move it.',
    onMove: () => undefined,
  },
  actionsLabel: `Actions for ${label}`,
  actions: [
    { value: 'rename', label: 'Rename', icon: Pencil, onSelect: () => undefined },
    { value: 'down', label: 'Move down', icon: ArrowDown, onSelect: () => undefined },
  ],
  empty: (
    <Text as="p" tone="muted">
      No tasks in this section yet.
    </Text>
  ),
  footer: (
    <Button variant="ghost" size="sm">
      Add task
    </Button>
  ),
  subgroups: [{ key: 'all', items: titles.map(item) }],
});

export const Ordered: Story = {
  tags: ['!dev'],
  args: {
    title: 'Tasks',
    progress: '0 of 2',
    columns: 1,
    softOrder: true,
    groups: [plan('To buy', ['Strings', 'A tuner']), plan('To learn', [])],
  },
};

export const Renaming: Story = {
  tags: ['!dev'],
  args: {
    ...Ordered.args,
    groups: [
      {
        ...plan('To buy', ['Strings', 'A tuner']),
        renaming: {
          field: {
            label: 'Rename To buy',
            placeholder: 'Section name',
            saveLabel: 'Save',
            cancelLabel: 'Cancel',
            tooShortMessage: 'Write a name.',
            counterLabel: (length, max) => `${String(length)} of ${String(max)} characters`,
          },
          onCancel: () => undefined,
          onRename: () => undefined,
        },
      },
    ],
  },
};

export const Empty: Story = {
  tags: ['!dev'],
  args: {
    groups: [],
    empty: (
      <Text as="p" tone="muted">
        No habit matches these filters.
      </Text>
    ),
  },
};

export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['[data-part="collapsible"] > div'] } },
};

export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['h3 > button'] } },
};
