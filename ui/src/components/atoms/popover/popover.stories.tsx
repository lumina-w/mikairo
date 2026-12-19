import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarDays } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Popover } from '@/components/atoms/popover';
import { Text } from '@/components/atoms/text';
import { cn } from '@/lib/cn';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Popover',
  component: Popover,
  tags: ['beta'],
  args: {
    label: 'Week plan',
    // Controlled, so every preview stays open: Radix closes a popover when the focus leaves it.
    open: true,
    // The card clips the panel, so it keeps its side even near the edge of the window.
    avoidCollisions: false,
    // The page does not jump to the panel of a preview.
    onOpenAutoFocus: (event: Event) => event.preventDefault(),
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
  // The panel floats, so an open preview reserves its room (272 px wide, 104 px below the trigger,
  // or above it for the top side): the trigger and the open panel are centered together in the
  // preview, the trigger on the side the panel aligns to.
  decorators: [
    (Story, { args }) => (
      <div
        className={cn(
          'flex',
          args.open && (args.side === 'top' ? 'w-[17rem] pt-[6.5rem]' : 'w-[17rem] pb-[6.5rem]'),
          args.align === 'end' ? 'justify-end' : args.align === 'center' ? 'justify-center' : '',
        )}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Popover>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const AlignCenter: Story = { tags: ['!dev'], args: { align: 'center' } };
export const AlignEnd: Story = { tags: ['!dev'], args: { align: 'end' } };
export const SideTop: Story = { tags: ['!dev'], args: { side: 'top' } };
export const Closed: Story = { tags: ['!dev'], args: { open: false } };
