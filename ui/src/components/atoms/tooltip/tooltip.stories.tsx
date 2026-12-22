import type { Meta, StoryObj } from '@storybook/react-vite';
import { Info } from 'lucide-react';
import { Icon } from '@/components/atoms/icon';
import { Tooltip, type TooltipSide } from '@/components/atoms/tooltip';
import { cn } from '@/lib/cn';

// The room is the bubble plus the invisible part of the trigger's 44 px hit area on the other side
// of the icon, so what shows (bubble and icon) is what sits centered.
const bubbleRoom: Record<TooltipSide, string> = {
  top: 'pt-[2.625rem]',
  bottom: 'pb-[2.625rem]',
  left: 'pl-56',
  right: 'pr-56',
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Tooltip',
  component: Tooltip,
  tags: ['beta'],
  args: {
    content: 'Days in a row you met the habit',
    // Controlled, so every preview stays open: Radix closes a tooltip when another one opens.
    open: true,
    // The examples show one side each, so the bubble keeps it even near the edge of the window.
    avoidCollisions: false,
    // A neutral trigger, so the page shows the tooltip and not another atom.
    children: (
      <span
        role="img"
        aria-label="Streak"
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a documentation trigger that must take focus
        tabIndex={0}
        className="inline-flex size-tap cursor-help items-center justify-center rounded-full text-fg-muted"
      >
        <Icon icon={Info} />
      </span>
    ),
  },
  argTypes: { children: { control: false } },
  // The bubble floats, so an open preview keeps its room on the side it opens to: the trigger and the
  // bubble are centered together in the preview.
  decorators: [
    (Story, { args }) => (
      <div className={cn('flex', args.open && bubbleRoom[args.side ?? 'top'])}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Tooltip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Right: Story = { tags: ['!dev'], args: { side: 'right' } };
export const Bottom: Story = { tags: ['!dev'], args: { side: 'bottom' } };
export const Left: Story = { tags: ['!dev'], args: { side: 'left' } };
export const Closed: Story = { tags: ['!dev'], args: { open: false } };
