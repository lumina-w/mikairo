import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { ReadingRow } from '@/components/molecules/reading-row';

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-md">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/ReadingRow',
  component: ReadingRow,
  tags: ['beta'],
  args: {
    date: '2026-12-14',
    locale: 'en-US',
    value: 76,
    unit: 'kg',
    onDelete: () => undefined,
    deleteLabel: (date: string) => `Delete the value of ${date}`,
  },
  argTypes: {
    dateFormat: { control: false },
    deleteLabel: { control: false },
    numberFormat: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof ReadingRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithNote: Story = {
  tags: ['!dev'],
  args: { date: '2026-12-10', value: 77, note: 'After the trip, before breakfast' },
};

export const Start: Story = {
  tags: ['!dev'],
  args: {
    date: '2026-12-01',
    value: 80,
    isStart: true,
    startLabel: 'Starting value',
    onDelete: undefined,
    deleteLabel: undefined,
  },
};

export const StartWithNote: Story = {
  tags: ['!dev'],
  args: { ...Start.args, note: 'The day the goal started' },
};

export const ReadOnly: Story = {
  tags: ['!dev'],
  args: { onDelete: undefined, deleteLabel: undefined },
};

export const Percentage: Story = {
  tags: ['!dev'],
  args: {
    unit: undefined,
    numberFormat: { style: 'unit', unit: 'percent' },
    value: 45,
    onDelete: undefined,
    deleteLabel: undefined,
  },
};

export const DeleteDisabled: Story = {
  tags: ['!dev'],
  args: { deleteDisabled: true, deleteDisabledReason: 'You are offline' },
};

export const Deleting: Story = {
  tags: ['!dev'],
  args: { deleting: true, deletingReason: 'Deleting the value' },
};

export const DeleteHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button'] } },
};

export const DeleteFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};

const deleteValueOf = (date: string) => `Delete the value of ${date}`;

export const History: Story = {
  tags: ['!dev'],
  render: () => (
    <ul className="m-0 p-0">
      <ReadingRow
        as="li"
        divider
        date="2026-12-14"
        locale="en-US"
        unit="kg"
        value={76}
        onDelete={() => undefined}
        deleteLabel={deleteValueOf}
      />
      <ReadingRow
        as="li"
        divider
        date="2026-12-10"
        locale="en-US"
        unit="kg"
        value={77}
        note="After the trip, before breakfast"
        onDelete={() => undefined}
        deleteLabel={deleteValueOf}
      />
      <ReadingRow
        as="li"
        divider
        date="2026-12-01"
        locale="en-US"
        unit="kg"
        value={80}
        isStart
        startLabel="Starting value"
      />
    </ul>
  ),
};
