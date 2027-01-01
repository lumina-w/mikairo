import type { Meta, StoryObj } from '@storybook/react-vite';
import { Briefcase, CircleSlash, Compass, HeartPulse } from 'lucide-react';
import { useState } from 'react';
import { fn } from 'storybook/test';
import { ObjectiveCard, type ObjectiveCardProps } from '@/components/organisms/objective-card';
import {
  VisionBoard,
  type VisionBoardColumn,
  type VisionBoardItem,
} from '@/components/organisms/vision-board';

// A drawn picture, so the stories need no file and no network.
const picture = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="skyblue"/><circle cx="12" cy="2.5" r="1.2" fill="white"/><path d="M0 9 5 4 8 7 11 3 16 9Z" fill="seagreen"/></svg>',
)}`;

const card = (
  id: string,
  title: string,
  props: Partial<ObjectiveCardProps> = {},
): VisionBoardItem => ({
  id,
  name: title,
  menu: [{ value: 'drop', label: 'Drop', icon: CircleSlash, onSelect: fn() }],
  render: (action) => (
    <ObjectiveCard
      area={{ name: 'Leisure', color: 'orange', icon: Compass }}
      title={title}
      link={<a href="#objective">{title}</a>}
      progress={25}
      expected={20}
      progressText="25%, expected 20%"
      statusLabel="In progress"
      deadline="By December"
      {...props}
      action={action}
    />
  ),
});

const planned = { status: 'planned', progress: 0, progressText: 'Not started' } as const;
const columns: VisionBoardColumn[] = [
  {
    value: 'planned',
    title: 'To start',
    emptyLabel: 'Drag an objective here',
    items: [
      card('guitar', 'Buy a guitar', { ...planned, figure: 'Target: $2,400,000' }),
      card('friends', 'Run ten kilometres', {
        ...planned,
        area: { name: 'Health', color: 'rose', icon: HeartPulse },
      }),
    ],
  },
  {
    value: 'active',
    title: 'In progress',
    emptyLabel: 'Drag an objective here',
    items: [
      card('trip', 'Travel to the coast', {
        image: picture,
        priorityLabel: 'High priority',
        figure: '$600,000 of $2,400,000',
      }),
      card('followers', 'Reach 50,000 followers', {
        area: { name: 'Work', color: 'indigo', icon: Briefcase },
        figure: '12,400 of 50,000 followers',
      }),
    ],
  },
  { value: 'achieved', title: 'Achieved', emptyLabel: 'Drag an objective here', items: [] },
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/VisionBoard',
  component: VisionBoard,
  tags: ['beta'],
  args: {
    'aria-label': 'Objectives of the year',
    columns,
    labels: {
      move: (name) => `Move ${name}`,
      moveTo: (column) => `Move to ${column}`,
      moveUp: 'Move up',
      moveDown: 'Move down',
      moved: (name, column, place, total) => `${name}: ${column}, ${place} of ${total}`,
    },
    onMove: fn(),
  },
  argTypes: { columns: { control: false }, labels: { control: false } },
  // The story keeps the moves, as the product does.
  render: function Render(args) {
    const [current, setCurrent] = useState(args.columns);
    return (
      <VisionBoard
        {...args}
        columns={current}
        onMove={(id, to, before) => {
          args.onMove(id, to, before);
          const item = current.flatMap(({ items }) => items).find((row) => row.id === id);
          if (!item) return;
          setCurrent(
            current.map((column) => {
              const items = column.items.filter((row) => row.id !== id);
              if (column.value === to) {
                const index = items.findIndex((row) => row.id === before);
                items.splice(index < 0 ? items.length : index, 0, item);
              }
              return { ...column, items };
            }),
          );
        }}
      />
    );
  },
} satisfies Meta<typeof VisionBoard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Empty: Story = {
  tags: ['!dev'],
  args: { columns: columns.map((column) => ({ ...column, items: [] })) },
};

export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Connect to move your objectives' },
};

/** A column longer than its limit keeps the rest behind its button. */
export const Limited: Story = {
  tags: ['!dev'],
  args: {
    limit: 2,
    labels: {
      ...meta.args.labels,
      more: (hidden) => `Show more (${hidden})`,
      less: 'Show less',
    },
    columns: columns.map((column) =>
      column.value === 'planned'
        ? {
            ...column,
            items: [
              ...column.items,
              card('book', 'Read twelve books', planned),
              card('garden', 'Plant a garden', planned),
            ],
          }
        : column,
    ),
  },
};

export const InProgressFirst: Story = {
  tags: ['!dev'],
  args: { defaultColumn: 'active' },
};
