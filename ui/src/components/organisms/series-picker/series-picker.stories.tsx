import type { Meta, StoryObj } from '@storybook/react-vite';
import { Link } from '@/components/atoms/link/link';
import { SeriesPicker } from '@/components/organisms/series-picker';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/SeriesPicker',
  component: SeriesPicker,
  tags: ['beta'],
  args: {
    defaultValue: 'deep-work',
    empty: {
      action: <Link href="#settings-calendars">Open calendar settings</Link>,
      description:
        'Your connected calendars have no events to link. Add one in your calendar app, or include another calendar.',
      title: 'No series in your calendars',
    },
    hint: 'Each series can belong to one active habit.',
    legend: 'Calendar series',
    series: [
      {
        calendarColor: '#039be5',
        calendarName: 'Work',
        next: 'Next: Mon 23 Dec, 07:00 to 08:00',
        recurrence: 'Every weekday',
        title: 'Deep work block',
        value: 'deep-work',
      },
      {
        calendarColor: '#33b679',
        calendarName: 'Personal',
        next: 'Next: Tue 24 Dec, 18:30 to 19:30',
        recurrence: 'Every Tuesday and Thursday',
        title: 'Guitar practice',
        value: 'guitar',
      },
      {
        calendarColor: '#33b679',
        calendarName: 'Personal',
        disabled: true,
        disabledReason: 'Read 20 pages already uses this series.',
        next: 'Next: Mon 23 Dec, 21:00 to 21:30',
        recurrence: 'Every day',
        title: 'Reading before bed',
        value: 'reading',
      },
    ],
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-120">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SeriesPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Loading: Story = { tags: ['!dev'], args: { hint: undefined, loading: true } };

export const Empty: Story = { tags: ['!dev'], args: { hint: undefined, series: [] } };

export const WithError: Story = {
  tags: ['!dev'],
  args: { defaultValue: undefined, error: 'Choose the series this habit follows.', required: true },
};

export const InParts: Story = {
  tags: ['!dev'],
  args: {
    pages: {
      size: 2,
      name: 'Parts of the list',
      status: (part: number, parts: number) => `Part ${part} of ${parts}`,
      pageLabel: (part: number) => `Part ${part}`,
      previousLabel: 'Previous part',
      nextLabel: 'Next part',
      firstPageReason: 'This is the first part',
      lastPageReason: 'This is the last part',
    },
  },
};
