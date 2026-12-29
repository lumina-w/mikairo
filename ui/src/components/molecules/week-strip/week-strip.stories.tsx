import type { Meta, StoryObj } from '@storybook/react-vite';
import { type WeekStripDay, WeekStrip } from '@/components/molecules/week-strip';

const names = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const results: [number, number][] = [
  [4, 4],
  [4, 3],
  [3, 1],
  [4, 0],
  [4, 0],
  [0, 0],
  [2, 0],
];

const week = (links: boolean): WeekStripDay[] =>
  results.map(([due, met], index) => {
    const number = String(14 + index);
    return {
      date: `2026-12-${number}`,
      due,
      href: links ? `#calendar-2026-12-${number}` : undefined,
      label:
        due === 0
          ? `${names[index]} ${number}: nothing scheduled`
          : `${names[index]} ${number}: ${met} of ${due} met`,
      letter: names[index]!.charAt(0),
      met,
      number,
    };
  });

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/WeekStrip',
  component: WeekStrip,
  tags: ['beta'],
  args: { days: week(true), label: 'This week', today: '2026-12-16' },
  argTypes: { days: { control: false } },
  decorators: [
    (Story) => (
      <div className="w-full max-w-90">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof WeekStrip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Static: Story = {
  tags: ['!dev'],
  args: { days: week(false) },
};

export const Selected: Story = {
  tags: ['!dev'],
  args: { selected: '2026-12-18' },
};

export const TransitionWeek: Story = {
  tags: ['!dev'],
  args: { days: week(true).slice(2), label: 'This week, from Wednesday' },
};

export const DayHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['li:nth-child(3) a'] } },
};

export const DayFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['li:nth-child(3) a'] } },
};
