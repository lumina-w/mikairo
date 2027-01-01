import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { BarList } from '@/components/organisms/bar-list';

/** A phone-wide column, like a section of a report. */
const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-80">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/BarList',
  component: BarList,
  tags: ['beta'],
  args: {
    label: 'Compliance by group',
    locale: 'en-US',
    nameHeader: 'Group',
    valueHeader: 'Compliance',
    items: [
      { id: 'build', label: 'Build habits', value: 86 },
      { id: 'quit', label: 'Quit habits', value: 100 },
      { id: 'goal', label: 'Run a half marathon', value: 58 },
    ],
  },
  argTypes: { items: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof BarList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Labels: Story = {
  tags: ['!dev'],
  args: {
    label: 'Compliance by label',
    nameHeader: 'Label',
    items: [
      { id: 'morning', label: 'Morning', value: 92 },
      { id: 'evening', label: 'Evening', value: 71 },
      { id: 'weekend', label: 'Weekend', value: 64 },
    ],
  },
};

export const Branches: Story = {
  tags: ['!dev'],
  args: {
    label: 'Compliance by branch',
    nameHeader: 'Branch',
    statusHeader: 'Result',
    items: [
      { id: 'a-health', label: 'Health', value: 88, color: 'teal', statusLabel: 'Approved' },
      { id: 'c-sport', label: 'Sport', value: 100, level: 1, statusLabel: 'Approved at target' },
      { id: 's-running', label: 'Running', value: 100, level: 2, statusLabel: 'Approved' },
      { id: 'c-food', label: 'Food', value: 76, level: 1, statusLabel: 'Approved' },
      { id: 'a-mind', label: 'Mind', value: 54, color: 'violet', statusLabel: 'Failed' },
      { id: 'c-study', label: 'Study', value: 54, level: 1, statusLabel: 'Failed' },
    ],
  },
};

export const Areas: Story = {
  tags: ['!dev'],
  args: {
    label: 'Compliance by area',
    nameHeader: 'Area',
    items: [
      { id: 'health', label: 'Health', value: 88, color: 'teal' },
      { id: 'mind', label: 'Mind', value: 54, color: 'violet' },
      { id: 'work', label: 'Work', value: 100, color: 'amber' },
    ],
  },
};

export const AllOnTrack: Story = {
  tags: ['!dev'],
  args: {
    items: [
      { id: 'build', label: 'Build habits', value: 100 },
      { id: 'quit', label: 'Quit habits', value: 94 },
    ],
  },
};

export const ProductTone: Story = {
  tags: ['!dev'],
  args: {
    statusHeader: 'Result',
    items: [
      { id: 'build', label: 'Build habits', value: 92, statusLabel: 'Approved' },
      {
        id: 'quit',
        label: 'Quit habits',
        value: 92,
        tone: 'danger',
        statusLabel: 'Failed',
      },
    ],
  },
};

export const Minimum: Story = {
  tags: ['!dev'],
  args: {
    label: 'Compliance by weekday',
    nameHeader: 'Day',
    minimumHeader: 'Minimum',
    items: [
      { id: 'mon', label: 'Monday', value: 94, minimum: 92 },
      { id: 'tue', label: 'Tuesday', value: 81, minimum: 90 },
      { id: 'wed', label: 'Wednesday', value: 100, minimum: 100 },
    ],
  },
};

export const ClosedPeriod: Story = {
  tags: ['!dev'],
  args: {
    ...Minimum.args,
    label: 'Compliance by area',
    nameHeader: 'Area',
    noteHeader: 'At the target',
    period: 'closed',
    items: [
      { id: 'health', label: 'Health', value: 94, minimum: 90, note: '11 of 18 at the target' },
      { id: 'mind', label: 'Mind', value: 71, minimum: 90, note: '3 of 7 at the target' },
    ],
  },
};

export const LongNames: Story = {
  tags: ['!dev'],
  args: {
    items: [
      { id: 'a', label: 'Read twenty pages of a book before going to sleep', value: 73 },
      { id: 'b', label: 'Practise the guitar scales with the metronome', value: 31 },
    ],
  },
};
