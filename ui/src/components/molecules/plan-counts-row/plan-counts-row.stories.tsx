import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { PlanCountsRow } from '@/components/molecules/plan-counts-row';

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-md">
    <Story />
  </div>
);

// A row with no bar or controls is only as wide as its words, so its frame hugs it in the middle.
const hug: Decorator = (Story) => (
  <div className="mx-auto w-fit">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/PlanCountsRow',
  component: PlanCountsRow,
  tags: ['beta'],
  args: {
    title: 'Deep work',
    locale: 'en-US',
    counts: { sessions: 4, planned: 8, done: 6, moved: 2, backlogDone: 3 },
    labels: {
      sessions: 'Sessions',
      planned: 'Planned',
      done: 'Done',
      moved: 'Moved',
      backlogDone: 'Backlog done',
    },
    doneText: (done: string, planned: string) => `${done} of ${planned} done`,
  },
  argTypes: {
    counts: { control: false },
    doneText: { control: false },
    labels: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof PlanCountsRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithCategory: Story = {
  tags: ['!dev'],
  args: {
    title: 'Study Spanish',
    color: 'indigo',
    counts: { sessions: 6, planned: 14, done: 9, moved: 5, backlogDone: 7 },
  },
};

export const AllDone: Story = {
  tags: ['!dev'],
  args: { counts: { sessions: 3, planned: 5, done: 5, moved: 0, backlogDone: 2 } },
};

export const NoPlan: Story = {
  tags: ['!dev'],
  decorators: [hug],
  args: { counts: { sessions: 2, planned: 0, done: 0, moved: 0, backlogDone: 1 } },
};

export const BacklogOnly: Story = {
  tags: ['!dev'],
  decorators: [hug],
  args: {
    title: 'Write the thesis',
    color: 'amber',
    counts: { sessions: 0, planned: 0, done: 0, moved: 0, backlogDone: 4 },
  },
};
