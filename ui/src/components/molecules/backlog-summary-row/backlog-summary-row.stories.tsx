import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { BacklogSummaryRow } from '@/components/molecules/backlog-summary-row';

/** A column up to 480 px, like the Plan tab of a goal, that the row fills. */
const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-120">
    <Story />
  </div>
);

const doneLabel = (n: string) => `${n} done`;
const pendingLabel = (n: string) => `${n} pending`;

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/BacklogSummaryRow',
  component: BacklogSummaryRow,
  tags: ['beta'],
  args: {
    title: 'Read 20 pages',
    color: 'teal',
    done: 4,
    pending: 6,
    doneLabel,
    pendingLabel,
    locale: 'en-US',
    href: '#habit-read',
    linkLabel: 'Edit',
    progress: { label: 'Backlog of Read 20 pages', valueText: '4 of 10 items done' },
  },
  argTypes: {
    doneLabel: { control: false },
    linkAs: { control: false },
    pendingLabel: { control: false },
    progress: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof BacklogSummaryRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const LinkWithoutBar: Story = { tags: ['!dev'], args: { progress: undefined } };

export const WithoutLink: Story = {
  tags: ['!dev'],
  args: { href: undefined, linkLabel: undefined },
};

export const WithoutLinkOrBar: Story = {
  tags: ['!dev'],
  args: { ...WithoutLink.args, progress: undefined, color: undefined },
};

export const LongTitle: Story = {
  tags: ['!dev'],
  args: { title: 'Write the first draft of the thesis chapter on habit formation' },
};

export const Empty: Story = {
  tags: ['!dev'],
  args: {
    done: 0,
    pending: 0,
    progress: { label: 'Backlog of Read 20 pages', valueText: 'No items' },
  },
};

export const AllDone: Story = {
  tags: ['!dev'],
  args: {
    done: 10,
    pending: 0,
    progress: { label: 'Backlog of Read 20 pages', valueText: '10 of 10 items done' },
  },
};

export const LinkHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['a'] } },
};

export const LinkFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['a'] } },
};

export const InList: Story = {
  tags: ['!dev'],
  render: () => (
    <ul className="m-0 p-0">
      <BacklogSummaryRow
        as="li"
        divider
        title="Read 20 pages"
        color="teal"
        done={4}
        pending={6}
        doneLabel={doneLabel}
        pendingLabel={pendingLabel}
        locale="en-US"
        href="#habit-read"
        linkLabel="Edit"
      />
      <BacklogSummaryRow
        as="li"
        divider
        title="Thesis writing"
        color="violet"
        done={12}
        pending={3}
        doneLabel={doneLabel}
        pendingLabel={pendingLabel}
        locale="en-US"
        href="#habit-thesis"
        linkLabel="Edit"
      />
    </ul>
  ),
};
