import type { Meta, StoryObj } from '@storybook/react-vite';
import { Stack } from '@/components/atoms/stack';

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
    // Two columns need the room of a page; every other story sits in a narrow column.
    (Story, { args }) => (
      <div className={args.columns === 2 ? 'w-full p-2' : 'w-64 p-2'}>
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
export const Tight: Story = { tags: ['!dev'], args: { gap: 2 } };
export const Loose: Story = { tags: ['!dev'], args: { gap: 8 } };
export const Centered: Story = { tags: ['!dev'], args: { align: 'center' } };
export const Between: Story = {
  tags: ['!dev'],
  args: {
    direction: 'horizontal',
    justify: 'between',
    align: 'center',
    children: [<Block key="1" label="Back" />, <Block key="2" label="Next" />],
  },
};

export const Gap1: Story = { tags: ['!dev'], args: { gap: 1 } };
export const Gap3: Story = { tags: ['!dev'], args: { gap: 3 } };
export const Gap5: Story = { tags: ['!dev'], args: { gap: 5 } };
export const Gap6: Story = { tags: ['!dev'], args: { gap: 6 } };
export const AlignStart: Story = { tags: ['!dev'], args: { align: 'start' } };
export const AlignEnd: Story = { tags: ['!dev'], args: { align: 'end' } };

const pair = [<Block key="1" label="Back" />, <Block key="2" label="Next" />];
export const JustifyStart: Story = {
  tags: ['!dev'],
  args: { direction: 'horizontal', gap: 2, justify: 'start', children: pair },
};
export const JustifyCenter: Story = {
  tags: ['!dev'],
  args: { direction: 'horizontal', gap: 2, justify: 'center', children: pair },
};
export const JustifyEnd: Story = {
  tags: ['!dev'],
  args: { direction: 'horizontal', gap: 2, justify: 'end', children: pair },
};

const items = ['Water', 'Reading', 'Walking'];
export const AsForm: Story = { tags: ['!dev'], args: { as: 'form', 'aria-label': 'Sign in' } };
export const AsSection: Story = {
  tags: ['!dev'],
  args: { as: 'section', 'aria-label': 'Account' },
};
export const AsFieldset: Story = { tags: ['!dev'], args: { as: 'fieldset' } };
export const AsList: Story = {
  tags: ['!dev'],
  args: {
    as: 'ul',
    gap: 2,
    children: items.map((label) => (
      <li key={label}>
        <Block label={label} />
      </li>
    )),
  },
};
export const AsOrderedList: Story = {
  tags: ['!dev'],
  args: {
    as: 'ol',
    gap: 2,
    children: items.map((label) => (
      <li key={label}>
        <Block label={label} />
      </li>
    )),
  },
};
export const AsListItem: Story = {
  tags: ['!dev'],
  render: (args) => (
    <Stack as="ul">
      <Stack {...args} />
    </Stack>
  ),
  args: { as: 'li', direction: 'horizontal', gap: 2, align: 'center' },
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
