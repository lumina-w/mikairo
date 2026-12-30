import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarDays, Pencil, Timer } from 'lucide-react';
import { type CategoryColor, CategoryDot } from '@/components/atoms/category-dot';
import { ListRow } from '@/components/molecules/list-row';
import { BottomSheet } from '@/components/organisms/bottom-sheet';
import {
  CalendarDayDetail,
  type CalendarDayDetailSection,
  formatCalendarDayDate,
} from '@/components/organisms/calendar-day-detail';

interface DayHabit {
  color: CategoryColor;
  id: string;
  name: string;
  value: string;
}
interface DayLog {
  id: string;
  manual: boolean;
  source: string;
  time: string;
  title: string;
}
interface DayBlock {
  id: string;
  range: string;
  title: string;
}

// The rows stand in for the ones the product composes; the day detail only lays them out.
const habits: CalendarDayDetailSection<DayHabit> = {
  title: 'Habits',
  emptyLabel: 'Nothing was scheduled on this day.',
  items: [
    { id: 'partner', name: 'Silent partner', color: 'indigo', value: '3 h 20 min' },
    { id: 'water', name: 'Water', color: 'cyan', value: '2 L' },
    { id: 'study', name: 'Self-study', color: 'violet', value: '20 of 45 min' },
    { id: 'read', name: 'Reading', color: 'teal', value: 'Done' },
  ],
  getKey: (habit) => habit.id,
  renderItem: (habit) => (
    <ListRow leading={<CategoryDot color={habit.color} />} title={habit.name} value={habit.value} />
  ),
};
const logs: CalendarDayDetailSection<DayLog> = {
  title: 'Logs and sessions',
  emptyLabel: 'No logs or sessions on this day.',
  items: [
    {
      id: 'l1',
      time: '8:04 to 8:54',
      title: 'Silent partner · 50 min',
      source: 'Session',
      manual: false,
    },
    { id: 'l2', time: '13:10', title: 'Water · +500 ml', source: 'Manual', manual: true },
  ],
  getKey: (log) => log.id,
  renderItem: (log) => (
    <ListRow
      icon={log.manual ? Pencil : Timer}
      title={log.title}
      description={log.time}
      value={log.source}
    />
  ),
};
const blocks: CalendarDayDetailSection<DayBlock> = {
  title: 'Calendar blocks',
  emptyLabel: 'No calendar blocks on this day.',
  items: [
    { id: 'b1', title: 'Silent partner', range: '8:00 to 12:00' },
    { id: 'b2', title: 'Self-study', range: '19:00 to 20:30' },
  ],
  getKey: (block) => block.id,
  renderItem: (block) => <ListRow icon={CalendarDays} title={block.title} value={block.range} />,
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/CalendarDayDetail',
  component: CalendarDayDetail,
  tags: ['beta'],
  args: {
    date: '2026-10-27',
    locale: 'en-GB',
    summary: '5 of 7 met the minimum · 71 %',
    habits,
    logs,
    blocks,
  },
  argTypes: {
    habits: { control: false },
    logs: { control: false },
    blocks: { control: false },
  },
  decorators: [
    (Story) => (
      // At most 320 px of content, a phone's width; a short day hugs its text, so it stays centred.
      <div className="w-fit max-w-84 p-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CalendarDayDetail>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

/** One tab of a Dialog: only the habits, two by two, under a tab that already names them. */
export const OnePart: Story = {
  tags: ['!dev'],
  args: {
    columns: 2,
    showHeading: false,
    habits: { ...habits, hideTitle: true },
    logs: undefined,
    blocks: undefined,
  },
};

export const InSheet: Story = {
  tags: ['!dev'],
  args: { showHeading: false },
  render: (args) => (
    <BottomSheet
      inline="sheet"
      open
      title={formatCalendarDayDate(args.date, args.locale)}
      closeLabel="Close"
      onClose={() => undefined}
    >
      <CalendarDayDetail {...args} />
    </BottomSheet>
  ),
};
export const WithoutCalendar: Story = {
  tags: ['!dev'],
  args: { blocks: undefined, summary: '2 of 4 met the minimum · 50 %' },
};
export const EmptyDay: Story = {
  tags: ['!dev'],
  args: {
    date: '2026-11-02',
    summary: undefined,
    habits: { ...habits, items: [] },
    logs: { ...logs, items: [] },
    blocks: { ...blocks, items: [] },
  },
};
