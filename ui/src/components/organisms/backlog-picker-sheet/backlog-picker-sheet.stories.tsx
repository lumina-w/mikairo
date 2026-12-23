import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import {
  BacklogPickerSheet,
  type BacklogPickerSheetGroup,
} from '@/components/organisms/backlog-picker-sheet';

const inColumn: Decorator = (Story) => (
  <div className="w-full p-2">
    <Story />
  </div>
);

const groups: BacklogPickerSheetGroup[] = [
  {
    id: 'none',
    title: 'No stage',
    items: [{ id: 'a', title: 'Buy running shoes' }],
  },
  {
    id: 'prep',
    title: 'Preparation',
    items: [
      { id: 'b', title: 'Plan the long run route' },
      { id: 'c', title: 'Book the physio' },
    ],
  },
];

const newItemField = {
  label: 'New item',
  placeholder: 'Write a new item',
  helper: 'Enter adds it to the backlog and to this plan',
  counterLabel: (length: number, max: number) => `${length} of ${max} characters`,
  tooShortMessage: 'Write a title for the item',
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews render the card in place (`inline`): several modal sheets cannot share one page.
const meta = {
  title: 'Organisms/BacklogPickerSheet',
  component: BacklogPickerSheet,
  tags: ['beta'],
  args: {
    open: true,
    inline: 'sheet',
    title: 'Add from the backlog',
    description: 'Pending items of Running.',
    closeLabel: 'Close',
    cancelLabel: 'Cancel',
    addLabel: (count: number) => (count === 1 ? 'Add 1 item' : `Add ${count} items`),
    addDisabledReason: 'Pick at least one item',
    countLabel: (count: number, limit: number) => `${count} of ${limit} in the plan`,
    emptyLabel: 'Nothing pending in the backlog.',
    limitReason: 'A plan holds 20 items at most',
    locale: 'en-US',
    groups,
    plannedCount: 2,
    onAdd: () => undefined,
    onClose: () => undefined,
  },
  argTypes: {
    addLabel: { control: false },
    countLabel: { control: false },
    groups: { control: false },
    newItemField: { control: false },
    onCreateItem: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof BacklogPickerSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Picked: Story = { tags: ['!dev'], args: { defaultValue: ['a', 'c'] } };

export const WithNewItem: Story = {
  tags: ['!dev'],
  args: { newItemField, onCreateItem: () => undefined },
};

export const WithNewItemPicked: Story = {
  tags: ['!dev'],
  args: { newItemField, onCreateItem: () => undefined, defaultValue: ['b'] },
};

export const Full: Story = {
  tags: ['!dev'],
  args: {
    plannedCount: 19,
    defaultValue: ['a'],
    newItemField,
    onCreateItem: () => undefined,
  },
};

export const Offline: Story = {
  tags: ['!dev'],
  args: {
    newItemField,
    onCreateItem: () => undefined,
    newItemDisabled: true,
    newItemDisabledReason: 'Connect to write a new item',
  },
};

export const NewItemError: Story = {
  tags: ['!dev'],
  args: {
    newItemField: { ...newItemField, error: 'The backlog is full: 300 items at most' },
    onCreateItem: () => undefined,
  },
};

export const Empty: Story = {
  tags: ['!dev'],
  args: {
    groups: [],
    emptyLabel: 'Nothing pending in the backlog. Write a new item below.',
    newItemField,
    onCreateItem: () => undefined,
  },
};

export const Modal: Story = { tags: ['!dev'], args: { inline: 'modal' } };
