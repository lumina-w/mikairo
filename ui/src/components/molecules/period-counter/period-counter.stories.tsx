import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { PeriodCounter, type PeriodCounterDay } from '@/components/molecules/period-counter';

const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const letters = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const words = { done: 'done', scheduled: 'scheduled', 'not-scheduled': 'not scheduled' };

/** A week due on Monday, Wednesday and Friday, with the given days done. */
function weekOf(doneDays: number[]): PeriodCounterDay[] {
  return names.map((name, index) => {
    const state = doneDays.includes(index)
      ? 'done'
      : [0, 2, 4].includes(index)
        ? 'scheduled'
        : 'not-scheduled';
    return { letter: letters[index] ?? '', label: `${name}, ${words[state]}`, state };
  });
}

// A typed decorator: an inline one would make Storybook infer the union props as never.
const column: Decorator = (Story) => (
  <div className="w-80 max-w-full p-4">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/PeriodCounter',
  component: PeriodCounter,
  tags: ['beta'],
  args: {
    period: 'week',
    days: weekOf([0, 2]),
    done: 2,
    target: 3,
    locale: 'en-US',
    periodLabel: 'this week',
  },
  argTypes: { days: { control: false } },
  decorators: [column],
} satisfies Meta<typeof PeriodCounter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithCaption: Story = {
  tags: ['!dev'],
  args: { caption: 'Weekly · M, W, F' },
};
export const WeekNotStarted: Story = {
  tags: ['!dev'],
  args: { caption: 'Weekly · M, W, F', days: weekOf([]), done: 0 },
};
export const WeekMet: Story = {
  tags: ['!dev'],
  args: { caption: 'Weekly · M, W, F', days: weekOf([0, 2, 4]), done: 3 },
};
export const Month: Story = {
  tags: ['!dev'],
  args: {
    period: 'month',
    days: undefined,
    caption: 'Monthly · 8 times',
    done: 5,
    target: 8,
    periodLabel: 'this month',
  },
};
export const MonthNotStarted: Story = { tags: ['!dev'], args: { ...Month.args, done: 0 } };
export const MonthMet: Story = { tags: ['!dev'], args: { ...Month.args, done: 8 } };
export const MonthPastTarget: Story = { tags: ['!dev'], args: { ...Month.args, done: 10 } };
export const Spanish: Story = {
  tags: ['!dev'],
  args: {
    ...Month.args,
    caption: 'Mensual · 8 veces',
    locale: 'es-CO',
    periodLabel: 'este mes',
  },
};
