import type { Meta, StoryObj } from '@storybook/react-vite';
import { SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { Text } from '@/components/atoms/text';
import { CollapsibleSection } from '@/components/molecules/collapsible-section';

const item = (title: string) => (
  <Card as="li" key={title} padding="sm" className="list-none">
    <Text as="span" variant="body">
      {title}
    </Text>
  </Card>
);

const groups = [
  {
    key: 'food',
    path: [
      { label: 'Health', href: '#health' },
      { label: 'Nutrition', href: '#nutrition' },
    ],
    items: ['Cook at home', 'Drink water'].map(item),
  },
  {
    key: 'body',
    path: [
      { label: 'Health', href: '#health' },
      { label: 'Physical health', href: '#physical-health' },
    ],
    items: ['Run', 'Stretch', 'Walk'].map(item),
  },
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/CollapsibleSection',
  component: CollapsibleSection,
  tags: ['beta'],
  args: {
    title: 'Habits to build',
    progress: '2 of 5',
    groups,
    columns: 2,
    limit: 4,
    moreLabel: (hidden) => `Show ${hidden} more`,
    lessLabel: 'Show less',
  },
  argTypes: { action: { control: false }, empty: { control: false }, groups: { control: false } },
} satisfies Meta<typeof CollapsibleSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Open: Story = { tags: ['!dev'], args: { open: true } };

export const Plain: Story = {
  tags: ['!dev'],
  args: {
    title: 'Blocks',
    progress: undefined,
    groups: [{ key: 'all', items: ['Deep work', 'Reading'].map(item) }],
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

export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };

export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
