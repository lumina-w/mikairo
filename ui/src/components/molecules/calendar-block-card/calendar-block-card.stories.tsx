import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Play } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { CalendarBlockCard } from '@/components/molecules/calendar-block-card';

const column: Decorator = (Story) => (
  <div className="w-full max-w-120">
    <Story />
  </div>
);

const narrow: Decorator = (Story) => (
  <div className="mx-auto w-full max-w-70">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/CalendarBlockCard',
  component: CalendarBlockCard,
  tags: ['beta'],
  args: {
    action: (
      <Button icon={Play} size="sm">
        Start session
      </Button>
    ),
    calendarColor: '#039be5',
    end: '2026-12-16T17:00:00Z',
    habits: 'Deep work · Write 500 words',
    live: true,
    liveLabel: 'Now',
    locale: 'en',
    start: '2026-12-16T13:00:00Z',
    timeZone: 'America/Bogota',
    title: 'Writing',
  },
  argTypes: { action: { control: false } },
  decorators: [column],
} satisfies Meta<typeof CalendarBlockCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Upcoming: Story = {
  tags: ['!dev'],
  args: {
    action: undefined,
    end: '2026-12-16T23:30:00Z',
    habits: 'Read 20 pages',
    live: false,
    liveLabel: undefined,
    start: '2026-12-16T22:30:00Z',
    title: 'Evening reading',
  },
};

export const WithNotice: Story = {
  tags: ['!dev'],
  args: { notice: 'Overlaps with Team meeting' },
};

export const InList: Story = {
  tags: ['!dev'],
  render: (args) => (
    <ul className="m-0 flex list-none flex-col gap-2 p-0">
      <CalendarBlockCard {...args} as="li" />
      <CalendarBlockCard
        as="li"
        calendarColor="#33b679"
        end="2026-12-16T23:30:00Z"
        habits="Read 20 pages"
        locale="en"
        start="2026-12-16T22:30:00Z"
        timeZone="America/Bogota"
        title="Evening reading"
      />
    </ul>
  ),
};

export const Narrow: Story = {
  tags: ['!dev'],
  decorators: [narrow],
};
