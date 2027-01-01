import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import {
  AlarmClock,
  Check,
  CircleCheck,
  Hourglass,
  Pencil,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Target,
  Telescope,
  X,
} from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { HabitLogRow, HabitLogRowAction } from '@/components/molecules/habit-log-row';
import { ListRow } from '@/components/molecules/list-row';
import { DesktopFrame } from '@/foundations/desktop-frame';

/** A phone-wide column, or the 1280 px screen when the story asks for the desktop. */
const inColumn: Decorator = (Story, { parameters }) =>
  parameters.desktop ? (
    <DesktopFrame height="auto">
      <div className="p-6">
        <Story />
      </div>
    </DesktopFrame>
  ) : (
    <div className="w-full max-w-90">
      <Story />
    </div>
  );

const answer = (
  <>
    <HabitLogRowAction column="secondary">
      <Button fullWidth icon={X} size="sm" variant="secondary">
        I didn&apos;t
      </Button>
    </HabitLogRowAction>
    <HabitLogRowAction column="primary">
      <Button fullWidth icon={Check} size="sm">
        I did it
      </Button>
    </HabitLogRowAction>
  </>
);

const change = (
  <HabitLogRowAction column="secondary">
    <Button fullWidth icon={RotateCcw} size="sm" variant="secondary">
      Change
    </Button>
  </HabitLogRowAction>
);

const amount = (
  <>
    <HabitLogRowAction column="secondary">
      <Button fullWidth icon={Pencil} size="sm" variant="secondary">
        Log
      </Button>
    </HabitLogRowAction>
    <HabitLogRowAction column="primary">
      <Button fullWidth icon={Plus} size="sm">
        5 pages
      </Button>
    </HabitLogRowAction>
  </>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/HabitLogRow',
  component: HabitLogRow,
  tags: ['beta'],
  args: {
    actions: amount,
    color: 'indigo',
    kind: { label: 'Several times a day', icon: Repeat, frequency: 'Daily' },
    onTitleClick: () => undefined,
    progress: { summary: '12 of 20 pages' },
    status: 'in-progress',
    statusLabel: 'In progress',
    streak: { count: 5, label: '5 day streak' },
    title: 'Read',
    titleHint: 'See the detail',
  },
  argTypes: { actions: { control: false }, link: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof HabitLogRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const YesOrNo: Story = {
  tags: ['!dev'],
  args: {
    actions: answer,
    color: 'violet',
    kind: { label: 'Yes or no', icon: CircleCheck, frequency: 'Daily' },
    progress: undefined,
    status: 'pending',
    statusLabel: 'To log',
    title: 'Meditate',
  },
};

export const Answered: Story = {
  tags: ['!dev'],
  args: {
    actions: change,
    color: 'violet',
    progress: undefined,
    status: 'goal-met',
    statusLabel: 'Done',
    title: 'Meditate',
  },
};

export const Session: Story = {
  tags: ['!dev'],
  args: {
    actions: (
      <Button icon={Play} size="sm">
        Start session
      </Button>
    ),
    progress: { summary: '0 of 120 min' },
    status: 'pending',
    statusLabel: 'Starts at 3:00 pm',
    title: 'Deep work',
  },
};

export const KindInfo: Story = {
  tags: ['!dev'],
  args: {
    kind: {
      label: 'Several times a day',
      icon: Repeat,
      frequency: 'Daily',
      info: {
        label: 'How Read is measured',
        content: <ListRow title="20 pages or more" description="Target met" />,
      },
    },
  },
};

export const TitleLink: Story = {
  tags: ['!dev'],
  args: { href: '#habit', onTitleClick: undefined, titleHint: undefined },
};

export const MinimumMet: Story = {
  tags: ['!dev'],
  args: { progress: { summary: '16 of 20 pages' }, status: 'min-met', statusLabel: 'Minimum met' },
};

export const TargetMet: Story = {
  tags: ['!dev'],
  args: {
    actions: change,
    progress: { summary: '20 of 20 pages' },
    status: 'goal-met',
    statusLabel: 'Target met',
  },
};

export const AtRisk: Story = { tags: ['!dev'], args: { atRiskLabel: 'At risk this week' } };

export const OverLimit: Story = {
  tags: ['!dev'],
  args: {
    actions: change,
    color: 'rose',
    overLimitLabel: 'Over the limit',
    progress: { summary: '4 cups · limit 2' },
    status: 'in-progress',
    statusLabel: 'Logged',
    streak: { count: 0, label: 'No streak yet' },
    title: 'Coffee',
  },
};

export const NotSynced: Story = { tags: ['!dev'], args: { pendingSyncLabel: 'Not synced' } };

export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    actions: (
      <Button icon={Check} size="sm" disabled disabledReason="You can log it from tomorrow">
        I did it
      </Button>
    ),
    progress: undefined,
    status: 'pending',
    statusLabel: 'Due tomorrow',
    title: 'Meditate',
  },
};

export const LongTitle: Story = {
  tags: ['!dev'],
  args: {
    atRiskLabel: 'At risk this week',
    pendingSyncLabel: 'Not synced',
    title: 'Read a chapter of the book I left half finished last year',
  },
};

const detail = { onTitleClick: () => undefined, titleHint: 'See the detail' };

const list = () => (
  <ul className="m-0 p-0">
    <HabitLogRow
      {...detail}
      as="li"
      divider
      actions={amount}
      color="indigo"
      progress={{
        summary: '12 pages · minimum 10 · target 20',
        parts: ['12 pages', 'minimum 10', 'target 20'],
      }}
      status="in-progress"
      statusLabel="In progress"
      streak={{ count: 5, label: '5 day streak' }}
      title="Read"
    />
    <HabitLogRow
      {...detail}
      as="li"
      divider
      actions={answer}
      color="violet"
      status="pending"
      statusLabel="To log"
      streak={{ count: 14, label: '14 day streak' }}
      title="Meditate"
    />
    <HabitLogRow
      {...detail}
      as="li"
      divider
      actions={change}
      color="blue"
      progress={{ summary: '2 L · minimum 1 · target 2', parts: ['2 L', 'minimum 1', 'target 2'] }}
      status="goal-met"
      statusLabel="Target met"
      streak={{ count: 3, label: '3 day streak' }}
      title="Drink water"
    />
  </ul>
);

const goalKind = { label: 'Monthly goal', icon: Target };

export const Goals: Story = {
  tags: ['!dev'],
  parameters: { desktop: true },
  render: () => (
    <ul className="m-0 p-0">
      <HabitLogRow
        {...detail}
        as="li"
        divider
        columns="goal"
        actions={
          <Button fullWidth icon={Pencil} size="sm" variant="secondary">
            Record
          </Button>
        }
        atRiskLabel="Behind"
        color="indigo"
        kind={{
          ...goalKind,
          frequency: 'January',
          due: { icon: Hourglass, label: '12 days left', tone: 'success' },
        }}
        objective={{ icon: Telescope, label: 'For: Learn every week' }}
        progress={{
          summary: '40% progress · 60% expected · Pages: 120 of 300',
          parts: ['40% progress', '60% expected', 'Pages: 120 of 300'],
        }}
        status="in-progress"
        statusLabel="In progress"
        title="Read more"
      />
      <HabitLogRow
        {...detail}
        as="li"
        divider
        columns="goal"
        actions={
          <Button fullWidth icon={Check} size="sm">
            Close
          </Button>
        }
        color="blue"
        kind={{
          ...goalKind,
          frequency: 'December',
          due: { icon: AlarmClock, label: 'Closes on its own on Jan 3', tone: 'danger' },
        }}
        objective={{ label: 'No objective', muted: true }}
        progress={{
          summary: '90% progress · Savings: $900 of $1,000',
          parts: ['90% progress', '', 'Savings: $900 of $1,000'],
        }}
        status="min-met"
        statusLabel="To close"
        title="Save"
      />
    </ul>
  ),
};

export const InList: Story = { tags: ['!dev'], render: list };

export const Desktop: Story = { tags: ['!dev'], parameters: { desktop: true }, render: list };

const inventory = () => (
  <ul className="m-0 p-0">
    <HabitLogRow
      {...detail}
      as="li"
      divider
      color="blue"
      feeds={{
        icon: Target,
        label: 'Goal: Sleep and eat better',
        hint: 'See the goal',
        onOpen: () => undefined,
      }}
      horizon="Horizon until March 31"
      kind={{ label: 'Several times a day', icon: Repeat, frequency: 'Daily' }}
      notices={[{ label: 'Changes on January 4', tone: 'info' }]}
      rules={['Minimum 1.5 L', 'Target 2 L']}
      streak={{ count: 14, label: '14 day streak' }}
      title="Drink water"
    />
    <HabitLogRow
      {...detail}
      as="li"
      divider
      color="violet"
      feeds={{ icon: Target, label: 'No goal' }}
      kind={{ label: 'Yes or no', icon: CircleCheck, frequency: 'Daily' }}
      title="Meditate"
    />
  </ul>
);

export const OutsideDay: Story = { tags: ['!dev'], render: inventory };

export const OutsideDayDesktop: Story = {
  tags: ['!dev'],
  parameters: { desktop: true },
  render: inventory,
};
