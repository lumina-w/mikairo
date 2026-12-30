import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { SectionMenu } from '@/components/molecules/section-menu';
import { cn } from '@/lib/cn';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/SectionMenu',
  component: SectionMenu,
  tags: ['beta'],
  args: {
    label: 'Go to a section',
    current: 'build',
    onSelect: fn(),
    items: [
      { key: 'blocks', label: 'Blocks', progress: '1 of 3 ended' },
      {
        key: 'build',
        label: 'Habits to build',
        progress: '2 of 7',
        items: [
          { key: 'build-health', label: 'Health', progress: '2 of 4' },
          { key: 'build-education', label: 'Education', progress: '0 of 3' },
        ],
      },
      { key: 'tasks', label: 'Tasks', progress: '1 of 5' },
    ],
    // Controlled, so every preview stays open: a click or the focus outside would close it.
    open: true,
    // The card clips the panel, so it keeps its side even near the edge of the window.
    avoidCollisions: false,
  },
  argTypes: { items: { control: false } },
  // The panel floats, so an open preview reserves its room below the button.
  decorators: [
    (Story, { args }) => (
      <div
        className={cn('flex w-full max-w-72', args.open ? 'justify-end pb-60' : 'justify-center')}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SectionMenu>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sections: Story = {
  tags: ['!dev'],
  args: {
    items: [
      { key: 'build', label: 'Habits to build', progress: '2 of 7' },
      { key: 'tasks', label: 'Tasks', progress: '1 of 5' },
      { key: 'savings', label: 'Savings' },
    ],
  },
};

export const Closed: Story = { tags: ['!dev'], args: { open: false } };

export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['li:last-of-type > button'] } },
};

export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['li:first-of-type > button'] } },
};
