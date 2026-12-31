import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stack } from '@/components/atoms/stack';
import { cn } from '@/lib/cn';

/** Placeholder blocks that make the gap and the alignment visible. */
function Block({ label, wide = false }: { label: string; wide?: boolean }) {
  return (
    <span
      className={
        wide
          ? 'rounded-control bg-action-subtle px-4 py-2 text-style-body-sm text-fg'
          : 'rounded-control bg-action-subtle px-3 py-2 text-style-body-sm text-fg'
      }
    >
      {label}
    </span>
  );
}

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Stack',
  component: Stack,
  tags: ['beta'],
  args: {
    children: [
      <Block key="1" label="Email" />,
      <Block key="2" label="Password" />,
      <Block key="3" label="Sign in" />,
    ],
  },
  argTypes: { children: { control: false } },
  decorators: [
    // Several columns need the room of a page; every other story sits in a narrow column. The dashed
    // frame shows the bounds of the stack, so its alignment and justification read inside them.
    (Story, { args }) => (
      <div
        className={cn(
          'rounded-control border border-dashed border-border p-2',
          args.columns && args.columns > 1 ? 'w-full' : 'w-64',
        )}
      >
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Stack>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Horizontal: Story = {
  tags: ['!dev'],
  args: { direction: 'horizontal', gap: 2, align: 'center' },
};
export const Wrapping: Story = {
  tags: ['!dev'],
  args: {
    direction: 'horizontal',
    gap: 2,
    wrap: true,
    children: ['Water', 'Reading', 'Walking', 'Sleep', 'Stretching'].map((label) => (
      <Block key={label} label={label} />
    )),
  },
};
export const TwoColumns: Story = {
  tags: ['!dev'],
  args: {
    as: 'ul',
    columns: 2,
    gap: 3,
    children: ['Water', 'Reading', 'Walking', 'Sleep'].map((label) => (
      <li key={label}>
        <Block label={label} wide />
      </li>
    )),
  },
};
export const ThreeColumns: Story = {
  tags: ['!dev'],
  args: {
    as: 'ul',
    columns: 3,
    children: ['Columns', 'Pace', 'To decide'].map((label) => (
      <li key={label}>
        <Block label={label} wide />
      </li>
    )),
  },
};
