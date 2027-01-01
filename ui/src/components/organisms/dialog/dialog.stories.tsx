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
    title: 'Close Read 12 books',
    closeLabel: 'Close',
    description: 'Its window is open until 31-12. Closing now settles it with the readings so far.',
    onClose: () => undefined,
    children: (
      <Text as="p" variant="body">
        Approved, a monthly goal pays 100 coins; failed, it deducts 200.
      </Text>
    ),
    actions: [
      { variant: 'primary', icon: Check, label: 'Close now', onSelect: () => undefined },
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
        Coins settle when a period or a goal closes: a day at its minimum, partial or target pays,
        and a missed day or a failed goal deducts.
      </Text>
    ),
    actions: undefined,
  },
};
export const Phone: Story = { tags: ['!dev'], args: { inline: 'sheet' } };
export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
export const ExtraLarge: Story = { tags: ['!dev'], args: { size: '2xl' } };
export const Loading: Story = {
  tags: ['!dev'],
  args: {
    actions: [
      {
        variant: 'primary',
        icon: Check,
        label: 'Close now',
        loadingReason: 'Closing the goal',
        onSelect: () => undefined,
      },
      { variant: 'ghost', label: 'Cancel', onSelect: () => undefined },
    ],
  },
};
