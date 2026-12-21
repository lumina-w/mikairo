import type { Meta, StoryObj } from '@storybook/react-vite';
import { Archive, Check, Trash2 } from 'lucide-react';
import { Text } from '@/components/atoms/text/text';
import { Dialog } from '@/components/organisms/dialog';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews render the card in place (`inline`): several modal dialogs cannot share one page.
const meta = {
  title: 'Organisms/Dialog',
  component: Dialog,
  tags: ['beta'],
  args: {
    open: true,
    inline: true,
    title: 'Move its habits',
    closeLabel: 'Close',
    description: 'Work is deleted. Its 4 habits stay and move to the category you pick.',
    onClose: () => undefined,
    children: (
      <Text as="p" variant="body">
        Without a category they show under No category in Today.
      </Text>
    ),
    actions: [
      { variant: 'primary', icon: Check, label: 'Move habits', onSelect: () => undefined },
      { variant: 'ghost', label: 'Cancel', onSelect: () => undefined },
    ],
  },
  argTypes: { children: { control: false }, actions: { control: false } },
  decorators: [
    (Story) => (
      <div className="p-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Dialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ThreeActions: Story = {
  tags: ['!dev'],
  args: {
    title: 'Delete Reading?',
    description: 'Its 32 logs are deleted with it.',
    children: (
      <Text as="p" variant="body">
        Archived, it keeps its logs and leaves Today.
      </Text>
    ),
    actions: [
      { variant: 'danger', icon: Trash2, label: 'Delete', onSelect: () => undefined },
      { variant: 'secondary', icon: Archive, label: 'Archive instead', onSelect: () => undefined },
      { variant: 'ghost', label: 'Cancel', onSelect: () => undefined },
    ],
  },
};
export const WithoutActions: Story = {
  tags: ['!dev'],
  args: {
    title: 'How coins work',
    description: undefined,
    children: (
      <Text as="p" variant="body">
        You earn coins for each minimum met, each goal reached and each focus session.
      </Text>
    ),
    actions: undefined,
  },
};
export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
export const Loading: Story = {
  tags: ['!dev'],
  args: {
    actions: [
      {
        variant: 'primary',
        icon: Check,
        label: 'Move habits',
        loadingReason: 'Moving the habits',
        onSelect: () => undefined,
      },
      { variant: 'ghost', label: 'Cancel', onSelect: () => undefined },
    ],
  },
};
