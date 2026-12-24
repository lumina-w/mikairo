import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { SessionRow } from '@/components/molecules/session-row';

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-md">
    <Story />
  </div>
);

const planLabel = (percent: string) => `Plan ${percent}`;

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/SessionRow',
  component: SessionRow,
  tags: ['beta'],
  args: {
    habit: 'Write the thesis',
    color: 'blue',
    locale: 'en-US',
    timeZone: 'UTC',
    startedAt: '2026-12-21T13:00:00Z',
    endedAt: '2026-12-21T13:50:00Z',
    focusedSeconds: 3000,
    status: 'completed',
    statusLabel: 'Completed',
    planProgress: 75,
    planLabel,
    noPlanLabel: 'No plan',
  },
  argTypes: { children: { control: false }, planLabel: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof SessionRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Interrupted: Story = {
  tags: ['!dev'],
  args: {
    endedAt: '2026-12-21T13:32:00Z',
    focusedSeconds: 1920,
    status: 'interrupted',
    statusLabel: 'Interrupted',
    planProgress: 33.33,
  },
};

export const InProgress: Story = {
  tags: ['!dev'],
  args: {
    endedAt: null,
    focusedSeconds: 1085,
    status: 'in_progress',
    statusLabel: 'In progress',
    planProgress: 0,
  },
};

export const WithoutPlan: Story = { tags: ['!dev'], args: { planProgress: null } };

export const LongSession: Story = {
  tags: ['!dev'],
  args: {
    habit: 'Practise the guitar scales of the new song',
    color: 'amber',
    startedAt: '2026-12-21T08:00:00Z',
    endedAt: '2026-12-21T11:00:00Z',
    focusedSeconds: 9600,
    planProgress: 100,
  },
};

export const Linked: Story = { tags: ['!dev'], args: { href: '#session' } };

export const LinkHover: Story = {
  tags: ['!dev'],
  args: { href: '#session' },
  parameters: { pseudo: { hover: ['a'] } },
};

export const LinkFocus: Story = {
  tags: ['!dev'],
  args: { href: '#session' },
  parameters: { pseudo: { focusVisible: ['a'] } },
};

export const History: Story = {
  tags: ['!dev'],
  render: () => (
    <ul className="m-0 p-0">
      <SessionRow
        as="li"
        divider
        habit="Write the thesis"
        color="blue"
        locale="en-US"
        timeZone="UTC"
        startedAt="2026-12-21T13:00:00Z"
        endedAt="2026-12-21T13:50:00Z"
        focusedSeconds={3000}
        status="completed"
        statusLabel="Completed"
        planProgress={75}
        planLabel={planLabel}
        noPlanLabel="No plan"
      />
      <SessionRow
        as="li"
        divider
        habit="Study Japanese"
        color="violet"
        locale="en-US"
        timeZone="UTC"
        startedAt="2026-12-21T15:00:00Z"
        endedAt="2026-12-21T15:20:00Z"
        focusedSeconds={1200}
        status="interrupted"
        statusLabel="Interrupted"
        planProgress={null}
        planLabel={planLabel}
        noPlanLabel="No plan"
      />
    </ul>
  ),
};
