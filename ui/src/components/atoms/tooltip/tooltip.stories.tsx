import type { Meta, StoryObj } from '@storybook/react-vite';
import { Info } from 'lucide-react';
import { Icon } from '@/components/atoms/icon';
import { Tooltip } from '@/components/atoms/tooltip';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Tooltip',
  component: Tooltip,
  tags: ['beta'],
  args: {
    content: 'Days in a row you met the habit',
    defaultOpen: true,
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
  decorators: [
    (Story) => (
      <div className="flex justify-center px-4 py-12">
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
export const Closed: Story = { tags: ['!dev'], args: { defaultOpen: false } };
