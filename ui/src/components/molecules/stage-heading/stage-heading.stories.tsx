import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import { Text } from '@/components/atoms/text';
import type { MenuItem } from '@/components/molecules/menu';
import { StageHeading } from '@/components/molecules/stage-heading';
import { cn } from '@/lib/cn';

const items = ['Pick the reading list', 'Buy the first book'];

/**
 * A phone-wide column with the stage's items under the heading, which the toggle controls. A
 * read-only stage has nothing at the end of its row, so its frame hugs the title and the items.
 */
const inColumn: Decorator = (Story, { args }) => (
  <div
    className={cn(
      'max-w-120',
      'actions' in args && args.actions !== undefined ? 'w-full' : 'w-fit',
    )}
  >
    <Story />
    <ul
      id="research-items"
      hidden={'expanded' in args && args.expanded === false}
      className="m-0 flex list-none flex-col gap-2 p-0 ps-14"
    >
      {items.map((title) => (
        <li key={title}>
          <Text as="span" variant="body">
            {title}
          </Text>
        </li>
      ))}
    </ul>
  </div>
);

const actions: MenuItem[] = [
  { value: 'rename', label: 'Rename', icon: Pencil, onSelect: () => undefined },
  { value: 'up', label: 'Move up', icon: ArrowUp, onSelect: () => undefined },
  { value: 'down', label: 'Move down', icon: ArrowDown, onSelect: () => undefined },
  { value: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onSelect: () => undefined },
];

const move = {
  label: 'Move Research',
  instructions: 'Use the up and down arrow keys to move it',
  onMove: () => undefined,
};

const renameField = {
  label: 'Rename Research',
  placeholder: 'Stage name',
  helper: 'Enter saves it, Esc cancels',
  counterLabel: (length: number, max: number) => `${length} of ${max} characters`,
  tooShortMessage: 'Write a name for the stage',
  saveLabel: 'Save',
  cancelLabel: 'Cancel',
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/StageHeading',
  component: StageHeading,
  tags: ['beta'],
  args: {
    title: 'Research',
    count: items.length,
    countLabel: (n: string) => `${n} pending items`,
    locale: 'en-US',
    controls: 'research-items',
    expanded: true,
    onExpandedChange: () => undefined,
    move,
    actions,
    actionsLabel: 'Actions for Research',
  },
  argTypes: {
    actions: { control: false },
    countLabel: { control: false },
    move: { control: false },
    onExpandedChange: { control: false },
    renameField: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof StageHeading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Collapsed: Story = { tags: ['!dev'], args: { expanded: false } };

export const Static: Story = {
  tags: ['!dev'],
  args: { controls: undefined, expanded: undefined, onExpandedChange: undefined },
};

export const StaticNoCount: Story = {
  tags: ['!dev'],
  args: { ...Static.args, count: undefined, countLabel: undefined },
};

export const ReadOnly: Story = {
  tags: ['!dev'],
  args: { move: undefined, actions: undefined, actionsLabel: undefined },
};

export const ReadOnlyCollapsed: Story = {
  tags: ['!dev'],
  args: { ...ReadOnly.args, expanded: false },
};

export const LongTitle: Story = {
  tags: ['!dev'],
  args: { title: 'Research the training plans of three marathon clubs' },
};

export const Renaming: Story = {
  tags: ['!dev'],
  args: { renaming: true, renameField, onRename: () => undefined, onRenameCancel: () => undefined },
};

export const RenamingError: Story = {
  tags: ['!dev'],
  args: { ...Renaming.args, renameField: { ...renameField, error: 'You are offline' } },
};

export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Connect to edit the backlog' },
};

export const ToggleHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button.group[aria-expanded]'] } },
};

export const ToggleFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button.group[aria-expanded]'] } },
};
