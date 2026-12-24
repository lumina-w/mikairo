import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/components/atoms/button';
import { StartableHabitRow } from '@/components/molecules/startable-habit-row';

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-md">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/StartableHabitRow',
  component: StartableHabitRow,
  tags: ['beta'],
  args: {
    habit: 'Write the thesis',
    color: 'blue',
    locale: 'en-US',
    timeZone: 'UTC',
    state: 'startable',
    blockStart: '2026-12-21T13:00:00Z',
    blockEnd: '2026-12-21T15:00:00Z',
    blockLabel: (range: string) => `Block ${range}`,
    startLabel: 'Start',
    onStart: () => undefined,
  },
  argTypes: {
    blockLabel: { control: false },
    fix: { control: false },
    nextBlockLabel: { control: false },
    timeFormat: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof StartableHabitRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SessionRunning: Story = {
  tags: ['!dev'],
  args: { startDisabled: true, startDisabledReason: 'Another session is running' },
};

const upcoming = {
  state: 'upcoming',
  blockStart: undefined,
  blockEnd: undefined,
  blockLabel: undefined,
  startDisabledReason: 'Starts 5 minutes before the block',
} as const;

export const Upcoming: Story = {
  tags: ['!dev'],
  args: {
    ...upcoming,
    habit: 'Study Japanese',
    color: 'violet',
    nextBlockStart: '2026-12-21T19:30:00Z',
    nextBlockLabel: (time: string) => `Next block ${time}`,
  },
};

export const UpcomingTomorrow: Story = {
  tags: ['!dev'],
  args: {
    ...upcoming,
    habit: 'Practise the piano',
    color: 'amber',
    nextBlockStart: '2026-12-22T12:00:00Z',
    nextBlockLabel: (time: string) => `Next block ${time}`,
    timeFormat: { weekday: 'short', hour: 'numeric', minute: '2-digit' },
  },
};

export const NoNextBlock: Story = {
  tags: ['!dev'],
  args: { ...upcoming, habit: 'Deep work', startDisabledReason: 'No block in your calendar' },
};

const blocked = { ...upcoming, state: 'blocked' } as const;

export const Blocked: Story = {
  tags: ['!dev'],
  args: {
    ...blocked,
    habit: 'Read papers',
    color: 'teal',
    startDisabledReason: 'Your calendar is not connected',
    fix: (
      <Button variant="ghost" size="sm" className="-ms-3">
        Connect Google Calendar
      </Button>
    ),
  },
};

export const BlockedWithoutFix: Story = {
  tags: ['!dev'],
  args: {
    ...blocked,
    habit: 'Read papers',
    color: 'teal',
    startDisabledReason: 'This habit does not count time',
  },
};

export const StartHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button'] } },
};

export const StartFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};

export const SessionsList: Story = {
  tags: ['!dev'],
  render: () => (
    <ul className="m-0 p-0">
      <StartableHabitRow
        as="li"
        divider
        habit="Write the thesis"
        color="blue"
        locale="en-US"
        timeZone="UTC"
        state="startable"
        blockStart="2026-12-21T13:00:00Z"
        blockEnd="2026-12-21T15:00:00Z"
        blockLabel={(range) => `Block ${range}`}
        startLabel="Start"
        onStart={() => undefined}
      />
      <StartableHabitRow
        as="li"
        divider
        habit="Study Japanese"
        color="violet"
        locale="en-US"
        timeZone="UTC"
        state="upcoming"
        nextBlockStart="2026-12-21T19:30:00Z"
        nextBlockLabel={(time) => `Next block ${time}`}
        startDisabledReason="Starts 5 minutes before the block"
        startLabel="Start"
        onStart={() => undefined}
      />
      <StartableHabitRow
        as="li"
        divider
        habit="Read papers"
        color="teal"
        locale="en-US"
        timeZone="UTC"
        state="blocked"
        startDisabledReason="Your calendar is not connected"
        startLabel="Start"
        onStart={() => undefined}
      />
    </ul>
  ),
};
