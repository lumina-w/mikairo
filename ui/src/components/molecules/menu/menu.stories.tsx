import type { Meta, StoryObj } from '@storybook/react-vite';
import { CheckCheck, CornerDownRight, Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { fn } from 'storybook/test';
import { IconButton } from '@/components/atoms/icon-button';
import { Menu, type MenuItem } from '@/components/molecules/menu';
import { cn } from '@/lib/cn';

const rename: MenuItem = { value: 'rename', label: 'Rename', icon: Pencil, onSelect: fn() };
const move: MenuItem = {
  value: 'move',
  label: 'Move to stage',
  icon: CornerDownRight,
  onSelect: fn(),
};
const done: MenuItem = { value: 'done', label: 'Mark as done', icon: CheckCheck, onSelect: fn() };
const remove: MenuItem = {
  value: 'delete',
  label: 'Delete',
  icon: Trash2,
  tone: 'danger',
  onSelect: fn(),
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/Menu',
  component: Menu,
  tags: ['beta'],
  args: {
    label: 'Actions for Buy running shoes',
    items: [rename, move, remove],
    // Controlled, so every preview stays open: a click or the focus outside would close it.
    open: true,
    // The card clips the menu, so it keeps its side even near the edge of the window.
    avoidCollisions: false,
    trigger: <IconButton icon={Ellipsis} aria-label="Actions for Buy running shoes" />,
  },
  argTypes: { items: { control: false }, trigger: { control: false } },
  // The menu floats, so an open preview reserves its room below the trigger (above it for the
  // top side), with the trigger on the side the menu lines up with; a closed one is centred.
  decorators: [
    (Story, { args }) => (
      <div
        className={cn(
          'flex w-full max-w-52',
          args.open && (args.side === 'top' ? 'pt-44' : 'pb-44'),
          !args.open ? 'justify-center' : args.align === 'start' ? 'justify-start' : 'justify-end',
        )}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Menu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Plain: Story = { tags: ['!dev'], args: { items: [rename, move, done] } };

export const AlignStart: Story = { tags: ['!dev'], args: { align: 'start' } };

export const SideTop: Story = { tags: ['!dev'], args: { side: 'top' } };

export const Closed: Story = { tags: ['!dev'], args: { open: false } };

export const DisabledItem: Story = {
  tags: ['!dev'],
  args: {
    items: [
      rename,
      { ...move, disabled: true, disabledReason: 'Editing the backlog needs a connection' },
      remove,
    ],
  },
};

export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['[role="menuitem"]:first-of-type'] } },
};

export const Focus: Story = {
  tags: ['!dev'],
  parameters: {
    pseudo: {
      focus: ['[role="menuitem"]:first-of-type'],
      focusVisible: ['[role="menuitem"]:first-of-type'],
    },
  },
};

export const DangerFocus: Story = {
  tags: ['!dev'],
  parameters: {
    pseudo: {
      focus: ['[role="menuitem"][data-tone="danger"]'],
      focusVisible: ['[role="menuitem"][data-tone="danger"]'],
    },
  },
};
