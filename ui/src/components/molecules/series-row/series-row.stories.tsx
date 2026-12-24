import * as RadioGroup from '@radix-ui/react-radio-group';
import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { SeriesRow } from '@/components/molecules/series-row';

// A typed decorator: an inline one would make Storybook infer the union props as never. The row
// only works inside a radio group, which a SeriesPicker provides in the product.
const group: Decorator = (Story, { parameters }) => (
  <RadioGroup.Root
    aria-label="Calendar series"
    defaultValue={(parameters.checked as string | undefined) ?? ''}
    className="w-full max-w-120 rounded-card border border-border bg-surface"
  >
    <Story />
  </RadioGroup.Root>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/SeriesRow',
  component: SeriesRow,
  tags: ['beta'],
  args: {
    calendarColor: '#039be5',
    calendarName: 'Work',
    next: 'Next: Mon 23 Dec, 07:00 to 08:00',
    recurrence: 'Every weekday',
    title: 'Deep work block',
    value: 'series-1',
  },
  decorators: [group],
} satisfies Meta<typeof SeriesRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Checked: Story = { tags: ['!dev'], parameters: { checked: 'series-1' } };

export const SingleEvent: Story = {
  tags: ['!dev'],
  args: {
    calendarColor: '#33b679',
    calendarName: 'Personal',
    next: 'Sat 28 Dec, 10:00 to 11:30',
    recurrence: undefined,
    title: 'Long run',
  },
};

export const WithoutColour: Story = {
  tags: ['!dev'],
  args: { calendarColor: null, calendarName: 'Family', next: undefined, title: 'Sunday lunch' },
};

export const Taken: Story = {
  tags: ['!dev'],
  args: {
    disabled: true,
    disabledReason: 'Read 20 pages already uses this series.',
  },
};

export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['[data-slot="series-row"]'] } },
};

export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['[role="radio"]'] } },
};
