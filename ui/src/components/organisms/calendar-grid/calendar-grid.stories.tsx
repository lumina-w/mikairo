import type { Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import {
  CalendarGrid,
  type CalendarGridDay,
  type CalendarGridDayInfo,
} from '@/components/organisms/calendar-grid';
import { heatmapLevel } from '@/components/organisms/heatmap';

const shares = [29, 43, 57, 71, 86, 100];

/** October 2026 up to `lastDay`; the 4th had nothing scheduled and the 12th nothing met. */
function october(lastDay: number): CalendarGridDay[] {
  return Array.from({ length: lastDay }, (_, index) => {
    const day = index + 1;
    const date = `2026-10-${String(day).padStart(2, '0')}`;
    if (day === 4) return { date, pct: null, level: 0 };
    const pct = day === 12 ? 0 : day === 27 ? 71 : shares[(day * 7) % shares.length]!;
    return { date, pct, level: heatmapLevel(pct / 100) };
  });
}

const dayLabel = ({ date, selected, summary, today }: CalendarGridDayInfo) => {
  const name = new Intl.DateTimeFormat('en', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  }).format(new Date(`${date}T00:00:00Z`));
  const share = !summary
    ? 'no data yet'
    : summary.pct === null
      ? 'nothing scheduled'
      : `${summary.pct}% met`;
  return [`${name}: ${share}`, today && 'today', selected && 'selected'].filter(Boolean).join(', ');
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/CalendarGrid',
  component: CalendarGrid,
  tags: ['beta'],
  args: {
    'aria-label': 'October 2026',
    month: '2026-10',
    today: '2026-10-28',
    locale: 'en',
    weekStartDay: 0,
    days: october(28),
    dayLabel,
    labels: {
      date: 'Date',
      completion: 'Completion',
      unscheduled: 'Nothing scheduled',
    },
    legendAction: (
      <Button variant="ghost" size="sm" onClick={fn()}>
        View as list
      </Button>
    ),
    onSelectDay: fn(),
    onMonthChange: fn(),
  },
  argTypes: {
    dayLabel: { control: false },
    days: { control: false },
    labels: { control: false },
    info: { control: false },
    legendAction: { control: false },
  },
  // The grid fills its column, so the preview gives it the whole width.
  decorators: [
    (Story) => (
      <div className="w-full">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CalendarGrid>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const PastMonth: Story = {
  tags: ['!dev'],
  args: { days: october(31), today: '2026-11-09', selectedDate: '2026-10-27' },
};

export const List: Story = {
  tags: ['!dev'],
  args: {
    view: 'list',
    // The product passes the count of each day, met over due, after its share.
    days: october(7).map((day) =>
      day.pct === null ? day : { ...day, detail: `${Math.round((day.pct / 100) * 7)}/7` },
    ),
    legendAction: (
      <Button variant="ghost" size="sm" onClick={fn()}>
        View as grid
      </Button>
    ),
  },
};

/** The narrowest phone: a 320 px column still fits seven 44 px days. */
export const Narrow: Story = {
  tags: ['!dev'],
  decorators: [
    (Story) => (
      <div className="mx-auto w-full max-w-80">
        <Story />
      </div>
    ),
  ],
};

export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button[data-date="2026-10-30"]'] } },
};

export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button[data-date="2026-10-28"]'] } },
};

export const WithInfo: Story = {
  tags: ['!dev'],
  args: {
    info: {
      label: 'How the month is worked out',
      content: (
        <Text as="p" variant="bodySm">
          A habit of 3 times a week counts over 3, not over 7 days.
        </Text>
      ),
    },
  },
};
