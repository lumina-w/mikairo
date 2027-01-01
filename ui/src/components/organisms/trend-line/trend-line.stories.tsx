import type { Meta, StoryObj } from '@storybook/react-vite';
import { type TrendLinePoint, TrendLine } from '@/components/organisms/trend-line';

const totals = [9.8, 11.2, 8.4, 12.6, 13.1, 10.5, 14, 12.2];
const weeks: TrendLinePoint[] = totals.map((value, index) => ({
  label: `W${38 + index}`,
  text: `Week ${38 + index}: ${value} L${value >= 10.5 ? ', minimum met' : ''}`,
  value,
}));

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/TrendLine',
  component: TrendLine,
  tags: ['beta'],
  args: {
    guides: [
      { label: 'Minimum', value: 10.5 },
      { label: 'Target', value: 14 },
    ],
    label: 'Water per week',
    max: 15,
    points: weeks,
    tableHeaders: { period: 'Week', value: 'Total' },
  },
  argTypes: { points: { control: false }, scale: { control: false } },
  decorators: [
    (Story) => (
      <div className="w-full max-w-120">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof TrendLine>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const OpenPeriod: Story = {
  tags: ['!dev'],
  args: {
    points: [
      ...weeks.slice(0, 7),
      { label: 'W45', open: true, text: 'Week 45, running: 6.1 L so far', value: 6.1 },
    ],
  },
};

/** Two periods with no value: a gap in the middle, and the running one still empty. */
export const EmptyPeriods: Story = {
  tags: ['!dev'],
  args: {
    guides: [{ label: 'Minimum', onAxis: true, text: '90 %', value: 90 }],
    label: 'Compliance per month, two of them empty',
    max: 100,
    points: [
      { label: 'Aug', text: '71 %', value: 71 },
      { label: 'Sep', text: '88 %', value: 88 },
      {
        label: 'Oct',
        detail: { title: 'October: no results', lines: [] },
        text: 'No results',
        value: null,
      },
      { label: 'Nov', text: '84 %', value: 84 },
      { label: 'Dec', text: '97 %', value: 97 },
      {
        label: 'Jan',
        detail: { title: 'January: no results yet', lines: [] },
        open: true,
        text: 'No results yet',
        value: null,
      },
    ],
    scale: [0, 50, 100].map((value) => ({ label: `${value} %`, value })),
    tableHeaders: { period: 'Month', value: 'Compliance' },
  },
};

export const Compliance: Story = {
  tags: ['!dev'],
  args: {
    guides: [
      { label: '90 %', value: 90 },
      { label: '50 %', value: 50 },
    ],
    label: 'Compliance per month',
    max: 100,
    points: ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'].map((label, index) => {
      const value = [62, 71, 88, 93, 84, 97][index]!;
      return { label, text: `${label}: ${value} %`, value };
    }),
    tableHeaders: { period: 'Month', value: 'Compliance' },
  },
};

/** A Y axis, with the minimum named on it and drawn over the area. */
export const WithScale: Story = {
  tags: ['!dev'],
  args: {
    ...Compliance.args,
    guides: [{ label: 'Minimum', onAxis: true, text: '90 %', value: 90 }],
    scale: [0, 50, 100].map((value) => ({ label: `${value} %`, value })),
  },
};

export const ManyPeriods: Story = {
  tags: ['!dev'],
  args: {
    guides: [],
    label: 'Pages per week, 26 weeks',
    labelEvery: 4,
    max: undefined,
    points: Array.from({ length: 26 }, (_, index) => {
      const value = 60 + ((index * 37) % 50);
      return { label: `W${20 + index}`, text: `Week ${20 + index}: ${value} pages`, value };
    }),
    tableHeaders: { period: 'Week', value: 'Pages' },
  },
};
