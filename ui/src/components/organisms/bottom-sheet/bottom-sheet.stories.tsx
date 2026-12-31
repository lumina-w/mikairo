import type { Meta, StoryObj } from '@storybook/react-vite';
import { Check } from 'lucide-react';
import { Button } from '@/components/atoms/button/button';
import { Text } from '@/components/atoms/text/text';
import { Breadcrumb } from '@/components/molecules/breadcrumb/breadcrumb';
import { BottomSheet } from '@/components/organisms/bottom-sheet';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews render the card in place (`inline`): several modal sheets cannot share one page.
const meta = {
  title: 'Organisms/BottomSheet',
  component: BottomSheet,
  tags: ['beta'],
  args: {
    open: true,
    inline: 'sheet',
    title: 'Log a session',
    closeLabel: 'Close',
    description: 'It is marked as manual in your history.',
    onClose: () => undefined,
    children: (
      <Text as="p" variant="body">
        Pick the habit, the date and how long it took.
      </Text>
    ),
    footer: (
      <>
        <Button variant="ghost">Cancel</Button>
        <Button icon={Check}>Save</Button>
      </>
    ),
  },
  argTypes: {
    breadcrumb: { control: false },
    children: { control: false },
    footer: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="w-full p-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BottomSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Modal: Story = { tags: ['!dev'], args: { inline: 'modal' } };
export const WithoutFooter: Story = {
  tags: ['!dev'],
  args: { title: 'Sort habits', description: undefined, footer: undefined },
};
export const WithBreadcrumb: Story = {
  tags: ['!dev'],
  args: {
    title: 'Drink water',
    description: undefined,
    footer: undefined,
    breadcrumb: (
      <Breadcrumb
        label="Where it is"
        items={[
          { label: 'Habits', href: '#habits' },
          { label: 'Health', href: '#health' },
          { label: 'Physical', href: '#physical' },
        ]}
      />
    ),
  },
};
export const LongContent: Story = {
  tags: ['!dev'],
  args: {
    title: 'Pick a habit',
    description: undefined,
    children: (
      <div className="flex h-60 flex-col gap-3">
        {['Read', 'Run', 'Meditate', 'Write', 'Stretch', 'Study', 'Walk', 'Draw'].map((habit) => (
          <Text key={habit} as="p" variant="body">
            {habit}
          </Text>
        ))}
      </div>
    ),
  },
  decorators: [
    (Story) => (
      <div className="flex h-80 w-full items-center *:max-h-full">
        <Story />
      </div>
    ),
  ],
};
