import type { Meta, StoryObj } from '@storybook/react-vite';
import { type HeatmapDay, type HeatmapLevel, Heatmap } from '@/components/organisms/heatmap';

const levelOf = (met: number, due: number): HeatmapLevel => {
  if (due === 0 || met === 0) return 0;
  const share = met / due;
  if (share >= 1) return 4;
  if (share >= 0.7) return 3;
  if (share >= 0.4) return 2;
  return 1;
};

/** 26 weeks ending on Sunday 21 Dec 2026, with weekends unscheduled and a steady pattern. */
const makeDays = (weeks: number): HeatmapDay[] =>
  Array.from({ length: weeks * 7 }, (_, index) => {
    const date = new Date(Date.UTC(2026, 11, 21 - (weeks * 7 - 1) + index));
    const weekday = date.getUTCDay();
    const due = weekday === 0 || weekday === 6 ? 0 : 1;
    const met = due === 0 ? 0 : (index * 7) % 10 < 7 ? 1 : 0;
    return { date: date.toISOString().slice(0, 10), due, level: levelOf(met, due), met };
  });

const dateFormat = new Intl.DateTimeFormat('en', {
  day: 'numeric',
  month: 'short',
  timeZone: 'UTC',
  weekday: 'long',
});

const describe = (day: HeatmapDay) => ({
  date: dateFormat.format(new Date(`${day.date}T00:00:00Z`)),
  value:
    day.due === 0
      ? 'Nothing scheduled'
      : `${day.met} of ${day.due} with the minimum · ${Math.round((day.met / day.due) * 100)} %`,
});

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/Heatmap',
  component: Heatmap,
  tags: ['beta'],
  args: {
    days: makeDays(26),
    describe,
    label: 'Last 26 weeks',
    legend: { less: 'Less', more: 'More' },
    tableHeaders: { date: 'Day', value: 'Result' },
  },
  argTypes: { days: { control: false }, describe: { control: false } },
  decorators: [
    (Story) => (
      <div className="w-full max-w-120">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Heatmap>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Large: Story = {
  tags: ['!dev'],
  args: { size: 'md' },
  decorators: [
    (Story) => (
      <div className="w-full max-w-200">
        <Story />
      </div>
    ),
  ],
};

export const SundayFirst: Story = {
  tags: ['!dev'],
  args: { days: makeDays(8), label: 'Last 8 weeks', weekStart: 0 },
};

export const Empty: Story = {
  tags: ['!dev'],
  args: {
    days: makeDays(8).map((day) => ({ ...day, level: 0, met: 0 })),
    label: 'Last 8 weeks',
  },
};
