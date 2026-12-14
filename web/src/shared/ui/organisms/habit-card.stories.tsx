import type { Meta, StoryObj } from '@storybook/react-vite';
import type { HabitStatus } from '@/shared/ui/atoms/status-pill';
import { habitFixtures } from '@/shared/ui/organisms/fixtures';
import { HabitCard } from '@/shared/ui/organisms/habit-card';

const meta = {
  title: 'Organisms/HabitCard',
  component: HabitCard,
  args: {
    habit: habitFixtures.quantity!,
    status: 'in-progress',
    detailsHref: '/habits/h2',
    onLog: () => undefined,
  },
} satisfies Meta<typeof HabitCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Check: Story = { args: { habit: habitFixtures.check!, status: 'pending' } };
export const Quantity: Story = {
  args: { habit: habitFixtures.quantity!, status: 'in-progress', step: 0.25, atRisk: true },
};
export const Multi: Story = { args: { habit: habitFixtures.multi!, status: 'in-progress' } };
export const Negative: Story = { args: { habit: habitFixtures.negative!, status: 'pending' } };
export const Calendar: Story = { args: { habit: habitFixtures.calendar!, status: 'in-progress' } };
export const CalendarInSession: Story = {
  args: { habit: habitFixtures.calendar!, status: 'in-progress', inSession: true },
};
export const Weekly: Story = {
  args: {
    habit: {
      ...habitFixtures.check!,
      period: {
        type: 'week',
        target: 3,
        done: 2,
        days: ['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((label, i) => ({
          label,
          name: label,
          state: i < 2 ? 'done' : i === 4 ? 'scheduled' : 'not-scheduled',
        })),
      },
    },
    status: 'in-progress',
  },
};

const statuses: HabitStatus[] = [
  'pending',
  'in-progress',
  'min-met',
  'goal-met',
  'missed',
  'protected',
];

export const AllStatuses: Story = {
  render: (args) => (
    <div className="grid max-w-3xl gap-3 md:grid-cols-2">
      {statuses.map((status) => (
        <HabitCard
          key={status}
          {...args}
          habit={{
            ...habitFixtures.quantity!,
            id: status,
            value: status === 'goal-met' ? 2 : status === 'min-met' ? 1.6 : 0.4,
          }}
          status={status}
          pendingSync={status === 'in-progress'}
          note={
            status === 'missed'
              ? 'Hoy no se pudo. Mañana cuenta de nuevo.'
              : status === 'protected'
                ? 'Tu protector cubrió este día. La racha sigue en 14.'
                : undefined
          }
        />
      ))}
    </div>
  ),
};
