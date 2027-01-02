import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@/components/atoms/text';
import { GroupResultCard } from '@/components/organisms/group-result-card';

/** A phone-wide column, like the summary of a report. */
// A phone column; `wide` gives the 640 px of a tablet or desktop column instead.
const inColumn: Decorator = (Story, { parameters }) => (
  <div className={parameters.wide ? 'w-full max-w-160' : 'w-full max-w-96'}>
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/GroupResultCard',
  component: GroupResultCard,
  tags: ['beta'],
  args: {
    title: 'All habits',
    description: 'Week 46, Nov 9 to 15',
    result: 'approved',
    resultLabel: 'Approved',
    locale: 'en-US',
    compliancePct: 90,
    complianceLabel: 'Compliance',
    complianceDetail: '27 of 30 due, 27 required',
    minimumPct: 90,
    averagePct: 84,
    averageLabel: 'Average',
    averageDetail: 'Information only',
    habitsApproved: 4,
    habitsLabel: 'Habits approved',
    habitsDetail: 'Of 5',
    bestStreak: 12,
    bestStreakLabel: 'Best streak',
    bestStreakDetail: 'Reading',
    freezesUsed: 1,
    freezesLabel: 'Freezes used',
    coins: 120,
    coinsLabel: 'Coins earned',
  },
  argTypes: { children: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof GroupResultCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ApprovedFiltered: Story = {
  tags: ['!dev'],
  args: {
    title: 'Health, build',
    description: 'November 2026',
    compliancePct: 93,
    complianceDetail: '56 of 60 due, 54 required',
    averagePct: 91,
    habitsApproved: 3,
    habitsDetail: 'Of 3',
    bestStreak: 21,
    bestStreakDetail: 'Running',
    freezesUsed: 0,
    coins: 340,
  },
};

export const ApprovedAtTarget: Story = {
  tags: ['!dev'],
  args: {
    result: 'approved_target',
    resultLabel: 'Approved at target',
    compliancePct: 100,
    complianceDetail: '30 of 30 due, 30 at target',
    averagePct: 100,
    habitsApproved: 5,
    coins: 210,
  },
};

export const ApprovedAtTargetQuarter: Story = {
  tags: ['!dev'],
  args: {
    title: 'Mind',
    description: 'Q4 2026',
    result: 'approved_target',
    resultLabel: 'Approved at target',
    compliancePct: 98,
    complianceDetail: '176 of 180 due, 170 at target',
    averagePct: 97,
    habitsApproved: 2,
    habitsDetail: 'Of 2',
    bestStreak: 64,
    bestStreakDetail: 'Meditate',
    freezesUsed: 2,
    coins: 860,
  },
};

export const Failed: Story = {
  tags: ['!dev'],
  args: {
    result: 'failed',
    resultLabel: 'Failed',
    compliancePct: 70,
    complianceDetail: '21 of 30 due, 27 required',
    averagePct: 74,
    habitsApproved: 2,
    bestStreak: 4,
    freezesUsed: 0,
    coins: 35,
  },
};

export const InProgress: Story = {
  tags: ['!dev'],
  args: {
    result: 'failed',
    resultLabel: 'In progress',
    period: 'open',
    compliancePct: 70,
    complianceDetail: '21 of 30 due, 27 required',
    averagePct: 74,
    habitsApproved: 2,
    bestStreak: 4,
    freezesUsed: 0,
    coins: 35,
  },
};

export const FailedQuit: Story = {
  tags: ['!dev'],
  args: {
    title: 'Quit habits',
    result: 'failed',
    resultLabel: 'Failed',
    compliancePct: 57,
    complianceDetail: '8 of 14 due, 13 required',
    averagePct: 57,
    habitsApproved: 0,
    habitsDetail: 'Of 1',
    bestStreak: 3,
    bestStreakDetail: 'No sugar',
    freezesUsed: 1,
    coins: -10,
  },
};

export const NotEvaluated: Story = {
  tags: ['!dev'],
  args: {
    habitsDetail: 'Of 5, 1 not evaluated',
    children: (
      <Text variant="caption" tone="muted">
        One habit is not evaluated: its frequency is quarterly, longer than this report.
      </Text>
    ),
  },
};

export const WithInfo: Story = {
  tags: ['!dev'],
  args: {
    resultInfo: {
      label: 'What the result means',
      content: <Text variant="bodySm">Approved from 90% of the due occurrences met.</Text>,
    },
    complianceInfo: {
      label: 'How the compliance is worked out',
      content: <Text variant="bodySm">The occurrences met out of the due ones.</Text>,
    },
    averageInfo: {
      label: 'How the average is worked out',
      content: <Text variant="bodySm">The mean of the compliance of each habit.</Text>,
    },
  },
};

// From 512 px of content the figures take three columns.
export const Wide: Story = { tags: ['!dev'], parameters: { wide: true } };
