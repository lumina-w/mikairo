import type { Meta, StoryObj } from '@storybook/react-vite';
import { DayDot, type DayDotProps } from '@/components/atoms/day-dot';

const week: Pick<DayDotProps, 'label' | 'letter' | 'state'>[] = [
  { letter: 'M', label: 'Monday, done', state: 'done' },
  { letter: 'T', label: 'Tuesday, not scheduled', state: 'not-scheduled' },
  { letter: 'W', label: 'Wednesday, done', state: 'done' },
  { letter: 'T', label: 'Thursday, not scheduled', state: 'not-scheduled' },
  { letter: 'F', label: 'Friday, scheduled', state: 'scheduled' },
  { letter: 'S', label: 'Saturday, not scheduled', state: 'not-scheduled' },
  { letter: 'S', label: 'Sunday, not scheduled', state: 'not-scheduled' },
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/DayDot',
  component: DayDot,
  tags: ['beta'],
  args: { letter: 'M', label: 'Monday, done', state: 'done' },
} satisfies Meta<typeof DayDot>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Scheduled: Story = {
  tags: ['!dev'],
  args: { letter: 'F', label: 'Friday, scheduled', state: 'scheduled' },
};
export const NotScheduled: Story = {
  tags: ['!dev'],
  args: { letter: 'T', label: 'Tuesday, not scheduled', state: 'not-scheduled' },
};
export const Medium: Story = { tags: ['!dev'], args: { size: 'md' } };

/** The period row of a HabitCard (3 px apart) or a PeriodCounter (6 px apart), in a named list. */
export const Week: Story = {
  tags: ['!dev'],
  render: (args) => (
    <ul
      aria-label="This week"
      className={`m-0 flex list-none p-0 ${args.size === 'md' ? 'gap-1.5' : 'gap-0.75'}`}
    >
      {week.map((day, index) => (
        <li key={index} className="flex">
          <DayDot {...day} size={args.size} />
        </li>
      ))}
    </ul>
  ),
};
export const WeekMedium: Story = { ...Week, tags: ['!dev'], args: { size: 'md' } };
