import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarDays } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Popover } from '@/components/atoms/popover';
import { Text } from '@/components/atoms/text';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Popover',
  component: Popover,
  tags: ['beta'],
  args: {
    label: 'Week plan',
    defaultOpen: true,
    trigger: (
      <Button variant="secondary" icon={CalendarDays}>
        This week
      </Button>
    ),
    children: (
      <Text as="p" variant="body" className="max-w-60">
        Three focus blocks are planned, the first on Monday at 08:00.
      </Text>
    ),
  },
  argTypes: { trigger: { control: false }, children: { control: false } },
  decorators: [
    (Story) => (
      <div className="flex min-h-48 justify-center px-4 pt-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const AlignEnd: Story = { tags: ['!dev'], args: { align: 'end' } };
export const Closed: Story = { tags: ['!dev'], args: { defaultOpen: false } };
