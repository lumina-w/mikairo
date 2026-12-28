import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import {
  NoticeRow,
  type NoticeRowReadProps,
  type NoticeRowType,
} from '@/components/molecules/notice-row';

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-md">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/NoticeRow',
  component: NoticeRow,
  tags: ['beta'],
  args: {
    type: 'milestone',
    title: '7 days in a row of Water',
    detail: 'Water',
    createdAt: '2026-12-21T13:05:00Z',
    locale: 'en-US',
    timeZone: 'UTC',
    href: '#habit',
    unread: true,
    unreadLabel: 'Unread',
    onOpen: () => undefined,
  },
  argTypes: {
    children: { control: false },
    onOpen: { control: false },
    // The nine values are listed on the Docs page; their names do not wrap in the Props table.
    type: { table: { type: { summary: 'NoticeRowType' } } },
  },
  decorators: [inColumn],
} satisfies Meta<typeof NoticeRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Read: Story = { tags: ['!dev'], args: { unread: false, unreadLabel: undefined } };

export const TargetDeleted: Story = {
  tags: ['!dev'],
  args: {
    href: undefined,
    unread: false,
    unreadLabel: undefined,
    type: 'goal_progress',
    title: 'Run a half marathon is behind its pace',
    detail: undefined,
    targetDeletedLabel: 'The goal was deleted',
  },
};

export const TargetDeletedUnread: Story = {
  tags: ['!dev'],
  args: {
    href: undefined,
    type: 'calendar_link_broken',
    title: 'A linked series is gone',
    detail: 'Gym',
    targetDeletedLabel: 'The habit was deleted',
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

export const LongTitle: Story = {
  tags: ['!dev'],
  args: {
    type: 'limit_proposal',
    title: 'Your week of Smoking was approved: lower your daily limit from 5 to 3 cigarettes?',
    detail: 'Week of Dec 14',
  },
};

const samples: { type: NoticeRowType; title: string; detail?: string; unread?: boolean }[] = [
  { type: 'milestone', title: '4 weeks clean of Smoking', detail: 'Smoking', unread: true },
  { type: 'report_ready', title: 'Your weekly report is ready', detail: 'Week of Dec 14' },
  { type: 'goal_closed', title: 'Read 12 books was achieved', detail: 'Goal' },
  { type: 'goal_progress', title: 'Run a half marathon is behind its pace', detail: 'Goal' },
  { type: 'habit_horizon_closed', title: 'Water passed its 66 days', detail: 'Water' },
  { type: 'limit_proposal', title: 'Lower the limit of Smoking to 3?', detail: 'Week of Dec 14' },
  { type: 'calendar_sync_error', title: 'The calendar could not sync', detail: 'Google Calendar' },
  { type: 'calendar_link_broken', title: 'A linked series is gone', detail: 'Gym' },
  { type: 'checkpoint_window_open', title: 'You can plan your next quarter', detail: 'Q3 2027' },
  {
    type: 'checkpoint_unplanned',
    title: 'Your quarter starts tomorrow with no plan',
    detail: 'Q3 2027',
  },
  { type: 'export_ready', title: 'Your data export is ready', detail: 'Account' },
];

const readProps = (unread = false): NoticeRowReadProps =>
  unread ? { unread: true, unreadLabel: 'Unread' } : {};

export const AllTypes: Story = {
  tags: ['!dev'],
  render: () => (
    <ul className="m-0 p-0">
      {samples.map((sample) => (
        <NoticeRow
          key={sample.type}
          as="li"
          divider
          href={`#${sample.type}`}
          createdAt="2026-12-21T13:05:00Z"
          locale="en-US"
          timeZone="UTC"
          {...readProps(sample.unread)}
          type={sample.type}
          title={sample.title}
          detail={sample.detail}
        />
      ))}
    </ul>
  ),
};

export const Inbox: Story = {
  tags: ['!dev'],
  render: () => (
    <ul className="m-0 p-0">
      <NoticeRow
        as="li"
        divider
        href="#water"
        type="milestone"
        title="7 days in a row of Water"
        detail="Water"
        createdAt="2026-12-21T13:05:00Z"
        locale="en-US"
        timeZone="UTC"
        unread
        unreadLabel="Unread"
      />
      <NoticeRow
        as="li"
        divider
        href="#report"
        type="report_ready"
        title="Your weekly report is ready"
        detail="Week of Dec 14"
        createdAt="2026-12-21T09:00:00Z"
        locale="en-US"
        timeZone="UTC"
      />
      <NoticeRow
        as="li"
        divider
        type="goal_closed"
        title="Read 12 books was achieved"
        createdAt="2026-12-19T23:00:00Z"
        locale="en-US"
        timeZone="UTC"
        targetDeletedLabel="The goal was deleted"
      />
    </ul>
  ),
};
