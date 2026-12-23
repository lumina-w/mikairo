import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { ArrowDown, ArrowUp, FolderInput, Pencil, Trash2 } from 'lucide-react';
import { BacklogItemRow } from '@/components/molecules/backlog-item-row';
import type { MenuItem } from '@/components/molecules/menu';
import { cn } from '@/lib/cn';

/**
 * A column up to 480 px, like the Plan tab of a habit, that the row fills. A docs preview clips
 * what floats out of it, so a row whose menu can open reserves the room of the menu below it.
 */
const inColumn: Decorator = (Story, { args }) => (
  <div
    className={cn(
      'w-full max-w-120',
      args.actions !== undefined && !args.readOnly && !args.disabled && !args.renaming && 'pb-60',
    )}
  >
    <Story />
  </div>
);

const actions: MenuItem[] = [
  { value: 'rename', label: 'Rename', icon: Pencil, onSelect: () => undefined },
  { value: 'stage', label: 'Move to a stage', icon: FolderInput, onSelect: () => undefined },
  { value: 'up', label: 'Move up', icon: ArrowUp, onSelect: () => undefined },
  { value: 'down', label: 'Move down', icon: ArrowDown, onSelect: () => undefined },
  { value: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onSelect: () => undefined },
];

const renameField = {
  label: 'Rename Buy running shoes',
  placeholder: 'Item name',
  helper: 'Enter saves it, Esc cancels',
  counterLabel: (length: number, max: number) => `${length} of ${max} characters`,
  tooShortMessage: 'Write a title for the item',
  saveLabel: 'Save',
  cancelLabel: 'Cancel',
};

const doneAt = {
  done: true,
  doneAt: '2026-12-14T15:00:00Z',
  doneAtLabel: (day: string) => `Done on ${day}`,
  timeZone: 'America/Bogota',
  move: undefined,
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/BacklogItemRow',
  component: BacklogItemRow,
  tags: ['beta'],
  args: {
    title: 'Buy running shoes',
    locale: 'en-US',
    move: {
      label: 'Move Buy running shoes',
      instructions: 'Use the up and down arrow keys to move it',
      onMove: () => undefined,
    },
    actions,
    actionsLabel: 'Actions for Buy running shoes',
  },
  argTypes: {
    actions: { control: false },
    dateFormat: { control: false },
    doneAtLabel: { control: false },
    move: { control: false },
    renameField: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof BacklogItemRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const LongTitle: Story = {
  tags: ['!dev'],
  args: { title: 'Compare the cushioning of three trail running shoes before the long run' },
};

export const Done: Story = { tags: ['!dev'], args: doneAt };

export const DoneWithoutDay: Story = {
  tags: ['!dev'],
  args: { done: true, move: undefined },
};

export const ReadOnly: Story = {
  tags: ['!dev'],
  args: { readOnly: true, readOnlyReason: 'The habit is archived', done: false },
};

export const ReadOnlyDone: Story = {
  tags: ['!dev'],
  args: { ...doneAt, readOnly: true, readOnlyReason: 'The habit is archived' },
};

export const Renaming: Story = {
  tags: ['!dev'],
  args: { renaming: true, renameField, onRename: () => undefined, onRenameCancel: () => undefined },
};

export const RenamingError: Story = {
  tags: ['!dev'],
  args: {
    ...Renaming.args,
    renameField: { ...renameField, error: 'The backlog is full: 300 items at most' },
  },
};

export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Connect to edit the backlog' },
};

export const CheckboxHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['input'] } },
};

export const CheckboxFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['input'] } },
};

const listMove = (title: string) => ({
  label: `Move ${title}`,
  instructions: 'Use the up and down arrow keys to move it',
  onMove: () => undefined,
});

export const InList: Story = {
  tags: ['!dev'],
  render: () => (
    <ul className="m-0 p-0">
      {['Buy running shoes', 'Plan the long run route', 'Book the physio'].map((title) => (
        <BacklogItemRow
          key={title}
          as="li"
          divider
          title={title}
          locale="en-US"
          move={listMove(title)}
          actions={actions}
          actionsLabel={`Actions for ${title}`}
        />
      ))}
    </ul>
  ),
};
