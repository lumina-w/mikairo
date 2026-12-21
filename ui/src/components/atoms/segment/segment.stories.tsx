import * as RadioGroup from '@radix-ui/react-radio-group';
import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Segment } from '@/components/atoms/segment';
import { cn } from '@/lib/cn';

// A segment only works inside a radio group, here the track a SegmentedControl draws, at the
// track height of its `size` (`md` unless the story sets `track: 'sm'`). Typed on its own:
// inferred inline, the union of Segment's props collapses the story args to never.
const inTrack: Decorator = (Story, { parameters }) => (
  <div className="flex justify-center">
    <RadioGroup.Root
      aria-label={(parameters as { group?: string }).group ?? 'Period'}
      value={
        (parameters as { checked?: boolean }).checked
          ? ((parameters as { checkedValue?: string }).checkedValue ?? 'week')
          : ''
      }
      className={cn(
        (parameters as { scale?: boolean }).scale
          ? 'grid w-60 grid-cols-5 gap-2'
          : cn(
              'inline-flex rounded-control bg-surface-sunken p-1',
              (parameters as { track?: 'sm' | 'md' }).track === 'sm'
                ? 'h-control-sm'
                : 'h-control-md',
            ),
      )}
    >
      <Story />
    </RadioGroup.Root>
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Segment',
  component: Segment,
  tags: ['beta'],
  args: { children: 'Week', value: 'week' },
  decorators: [inTrack],
} satisfies Meta<typeof Segment>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { checked: true, pseudo: { focusVisible: ['button'] } },
};
export const Selected: Story = { tags: ['!dev'], parameters: { checked: true } };
export const SmallTrack: Story = { tags: ['!dev'], parameters: { checked: true, track: 'sm' } };
export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Not available in your region' },
};

const tile = {
  args: {
    variant: 'tile',
    value: '7',
    children: '7',
  },
  parameters: {
    scale: true,
    group: 'How much experience do you have with habits?',
    checkedValue: '7',
  },
} as const;
export const Tile: Story = { tags: ['!dev'], ...tile };
export const TileSelected: Story = {
  tags: ['!dev'],
  ...tile,
  parameters: { ...tile.parameters, checked: true },
};
export const TileHover: Story = {
  tags: ['!dev'],
  ...tile,
  parameters: { ...tile.parameters, pseudo: { hover: ['button'] } },
};
export const TileFocus: Story = {
  tags: ['!dev'],
  ...tile,
  parameters: { ...tile.parameters, checked: true, pseudo: { focusVisible: ['button'] } },
};
export const TileDisabled: Story = {
  tags: ['!dev'],
  ...tile,
  args: { ...tile.args, disabled: true, disabledReason: 'Answer the previous question first' },
};
export const TileAnchor: Story = {
  tags: ['!dev'],
  ...tile,
  args: { variant: 'tile', value: '1', children: '1', 'aria-label': '1, I have never kept one' },
};
