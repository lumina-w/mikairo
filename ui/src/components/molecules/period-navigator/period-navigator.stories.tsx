import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { PeriodNavigator } from '@/components/molecules/period-navigator';

// A typed decorator: an inline one would make Storybook infer the union props as never. The frame
// hugs the navigator, so it sits in the middle of its preview.
const column: Decorator = (Story) => (
  <div className="w-fit max-w-120">
    <Story />
  </div>
);
// As narrow as the arrows and the period, so the current button wraps under them.
const narrow: Decorator = (Story) => (
  <div className="w-fit max-w-60">
    <Story />
  </div>
);

const noop = () => undefined;

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/PeriodNavigator',
  component: PeriodNavigator,
  tags: ['beta'],
  args: {
    'aria-label': 'Week',
    label: 'Week 46',
    description: 'Nov 9 to 15',
    previousLabel: 'Previous week',
    nextLabel: 'Next week',
    onPrevious: noop,
    onNext: noop,
  },
  argTypes: {
    onPrevious: { control: false },
    onNext: { control: false },
    onCurrent: { control: false },
  },
  decorators: [column],
} satisfies Meta<typeof PeriodNavigator>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const LabelOnly: Story = {
  tags: ['!dev'],
  args: {
    'aria-label': 'Month',
    label: 'November 2026',
    description: undefined,
    previousLabel: 'Previous month',
    nextLabel: 'Next month',
  },
};
export const Quarter: Story = {
  tags: ['!dev'],
  args: {
    'aria-label': 'Quarter',
    label: 'Q4 2026',
    description: undefined,
    previousLabel: 'Previous quarter',
    nextLabel: 'Next quarter',
  },
};
export const WithCurrent: Story = {
  tags: ['!dev'],
  args: {
    label: 'Week 44',
    description: 'Oct 26 to Nov 1',
    currentLabel: 'Go to this week',
    onCurrent: noop,
  },
};
export const WithCurrentNarrow: Story = {
  tags: ['!dev'],
  args: WithCurrent.args,
  decorators: [narrow],
};
export const Unread: Story = {
  tags: ['!dev'],
  args: {
    label: 'Week 44',
    description: 'Oct 26 to Nov 1',
    previousUnreadLabel: 'Unread reports',
    nextUnreadLabel: 'Unread reports',
  },
};
export const UnreadMonth: Story = {
  tags: ['!dev'],
  args: {
    'aria-label': 'Month',
    label: 'October 2026',
    description: undefined,
    previousLabel: 'Previous month',
    nextLabel: 'Next month',
    nextUnreadLabel: 'Unread reports',
    currentLabel: 'Go to this month',
    onCurrent: noop,
  },
};
export const PreviousDisabled: Story = {
  tags: ['!dev'],
  args: { previousDisabledReason: 'Your history starts this week' },
};
export const NextDisabled: Story = {
  tags: ['!dev'],
  args: { nextDisabledReason: 'Goals can be set up to next week' },
};
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button[aria-label="Next week"]'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button[aria-label="Previous week"]'] } },
};
export const CurrentFocus: Story = {
  ...WithCurrent,
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button:not([aria-label])'] } },
};
