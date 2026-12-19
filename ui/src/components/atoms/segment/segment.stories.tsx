import * as RadioGroup from '@radix-ui/react-radio-group';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { Segment } from '@/components/atoms/segment';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Segment',
  component: Segment,
  tags: ['beta'],
  args: { children: 'Week', value: 'week' },
  // A segment only works inside a radio group, here the track a SegmentedControl draws.
  decorators: [
    (Story, { parameters }) => (
      <div className="flex justify-center">
        <RadioGroup.Root
          aria-label="Period"
          value={(parameters as { checked?: boolean }).checked ? 'week' : ''}
          className="inline-flex h-control-md rounded-control bg-surface-sunken p-1"
        >
          <Story />
        </RadioGroup.Root>
      </div>
    ),
  ],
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
