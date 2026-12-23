import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { ArrowLeft, NotebookPen } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { ProgressBar } from '@/components/atoms/progress-bar';
import { SessionSummaryCard } from '@/components/organisms/session-summary-card';

/** A phone-wide column, like the summary screen of a session. */
const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-96">
    <Story />
  </div>
);

const pendingItems = [
  { id: '1', title: 'Buy running shoes' },
  { id: '2', title: 'Book the physio' },
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/SessionSummaryCard',
  component: SessionSummaryCard,
  tags: ['beta'],
  args: {
    title: 'Session completed',
    description: 'Running',
    status: 'completed',
    statusLabel: 'Completed',
    locale: 'en-US',
    focusedSeconds: 6000,
    focusedLabel: 'Focus minutes',
    cyclesCompleted: 2,
    cyclesLabel: 'Cycles',
    cyclesDetail: 'Of 2, 50/10',
    plan: { done: 3, planned: 5 },
    planLabel: 'Plan',
    planValueText: (done: string, planned: string) => `${done} of ${planned} done`,
    noPlanLabel: 'No plan',
    pendingLabel: 'Pending',
    pendingDescription: 'They move to your next session.',
    pendingItems,
    noteLabel: 'Note',
  },
  argTypes: {
    actions: { control: false },
    children: { control: false },
    pendingItems: { control: false },
    planValueText: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof SessionSummaryCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const AllDone: Story = {
  tags: ['!dev'],
  args: { plan: { done: 5, planned: 5 }, pendingItems: [] },
};

export const Interrupted: Story = {
  tags: ['!dev'],
  args: {
    title: 'Session finished',
    status: 'interrupted',
    statusLabel: 'Finished early',
    focusedSeconds: 1860,
    cyclesCompleted: 0,
    cyclesDetail: 'Of 2, 50/10',
    plan: { done: 1, planned: 3 },
  },
};

export const InterruptedNoPlan: Story = {
  tags: ['!dev'],
  args: {
    title: 'Session finished',
    status: 'interrupted',
    statusLabel: 'Finished early',
    focusedSeconds: 1500,
    cyclesCompleted: 1,
    cyclesDetail: 'Of 4, 25/5',
    plan: null,
    pendingItems: [],
  },
};

export const NoPlan: Story = { tags: ['!dev'], args: { plan: null, pendingItems: [] } };

export const WithNote: Story = {
  tags: ['!dev'],
  args: { note: 'Good focus after lunch. The route took longer than planned.' },
};

export const WithContentAndActions: Story = {
  tags: ['!dev'],
  args: {
    note: 'Good focus after lunch.',
    children: (
      <div className="flex flex-col gap-2">
        <ProgressBar
          label="Running this week"
          value={230}
          max={240}
          minimum={180}
          tone="success"
          valueText="3 h 50 min of 4 h, minimum reached"
        />
        <p className="m-0 text-style-caption text-fg-muted">3 h 50 min of 4 h, minimum reached</p>
      </div>
    ),
    actions: (
      <>
        <Button icon={ArrowLeft}>Back to Today</Button>
        <Button variant="secondary" icon={NotebookPen}>
          Edit the note
        </Button>
      </>
    ),
  },
};
