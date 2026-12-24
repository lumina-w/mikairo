import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { fn } from 'storybook/test';
import { TimeList, type TimeListProps } from '@/components/molecules/time-list';

/** Keeps the picked time, so the preview answers clicks like a product would. */
function PickedTimeList({ onSelect, value, ...props }: TimeListProps) {
  const [picked, setPicked] = useState(value);
  return (
    <TimeList
      {...props}
      value={picked}
      onSelect={(time, column) => {
        setPicked(time);
        onSelect(time, column);
      }}
    />
  );
}

// The list in a panel like the Popover of a FormField. Typed on its own: inferred inline, the union
// of TimeList's props collapses the story args to never.
const inPanel: Decorator = (Story) => (
  <div className="flex justify-center p-4">
    <div className="w-64 rounded-card border border-border bg-surface-elevated p-3 shadow-float">
      <Story />
    </div>
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/TimeList',
  component: TimeList,
  tags: ['beta'],
  args: {
    labels: { hours: 'Hours', minutes: 'Minutes', period: 'AM or PM' },
    locale: 'en',
    value: '08:30',
    onSelect: fn(),
  },
  render: (args) => <PickedTimeList {...args} />,
  decorators: [inPanel],
} satisfies Meta<typeof TimeList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const TwentyFourHours: Story = { tags: ['!dev'], args: { hourCycle: 24 } };
export const Empty: Story = { tags: ['!dev'], args: { value: '' } };
export const Range: Story = {
  tags: ['!dev'],
  args: {
    hourCycle: 24,
    value: '',
    min: '06:00',
    max: '21:30',
    minuteStep: 15,
    outOfRangeReason: 'Pick a time between 06:00 and 21:30',
  },
};
export const Spanish: Story = {
  tags: ['!dev'],
  args: {
    locale: 'es-CO',
    labels: { hours: 'Horas', minutes: 'Minutos', period: 'a. m. o p. m.' },
  },
};
// The first hour (12) is not the chosen one, so its hover shows; the focus sits on the chosen 8.
export const OptionHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['[data-column="hour"] button:first-child'] } },
};
export const OptionFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['[data-column="hour"] button[aria-pressed="true"]'] } },
};
