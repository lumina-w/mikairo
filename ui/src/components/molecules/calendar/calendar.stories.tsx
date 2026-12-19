import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { fn } from 'storybook/test';
import { Calendar, type CalendarProps } from '@/components/molecules/calendar';

/** Keeps the picked day, so the preview answers clicks like a product would. */
function PickedCalendar({ onSelect, value, ...props }: CalendarProps) {
  const [picked, setPicked] = useState(value);
  return (
    <Calendar
      {...props}
      value={picked}
      onSelect={(day) => {
        setPicked(day);
        onSelect(day);
      }}
    />
  );
}

const labels = {
  chooseMonth: 'Choose a month',
  chooseYear: 'Choose a year',
  previousMonth: 'Previous month',
  nextMonth: 'Next month',
  previousYear: 'Previous year',
  nextYear: 'Next year',
  previousYears: 'Previous years',
  nextYears: 'Next years',
  today: 'Today',
  clear: 'Clear',
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/Calendar',
  component: Calendar,
  tags: ['beta'],
  args: {
    labels,
    locale: 'en',
    today: '2026-12-19',
    value: '2026-12-22',
    onSelect: fn(),
  },
  render: (args) => <PickedCalendar {...args} />,
  decorators: [
    (Story) => (
      <div className="flex justify-center p-4">
        <div className="rounded-card border border-border bg-surface-elevated p-3 shadow-float">
          <Story />
        </div>
      </div>
    ),
  ],
} satisfies Meta<typeof Calendar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Empty: Story = { tags: ['!dev'], args: { value: '' } };
export const Range: Story = {
  tags: ['!dev'],
  args: { value: '', min: '2026-12-14', max: '2027-01-10' },
};
export const SundayStart: Story = { tags: ['!dev'], args: { weekStartDay: 6 } };
export const Spanish: Story = {
  tags: ['!dev'],
  args: {
    locale: 'es',
    labels: {
      chooseMonth: 'Elegir mes',
      chooseYear: 'Elegir año',
      previousMonth: 'Mes anterior',
      nextMonth: 'Mes siguiente',
      previousYear: 'Año anterior',
      nextYear: 'Año siguiente',
      previousYears: 'Años anteriores',
      nextYears: 'Años siguientes',
      today: 'Hoy',
      clear: 'Borrar',
    },
  },
};
export const WithoutActions: Story = {
  tags: ['!dev'],
  args: { labels: { ...labels, today: undefined, clear: undefined } },
};
