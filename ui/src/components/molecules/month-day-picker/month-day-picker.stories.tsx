import type { Meta, StoryObj } from '@storybook/react-vite';
import { MonthDayPicker } from '@/components/molecules/month-day-picker';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/MonthDayPicker',
  component: MonthDayPicker,
  tags: ['beta'],
  args: {
    label: 'Days of the month',
    locale: 'en',
    defaultValue: [1, 15],
  },
  decorators: [
    (Story) => (
      <div className="w-full max-w-90">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MonthDayPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const LateDay: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: [15, 31],
    hint: 'Months without day 31 use their last day.',
  },
};
export const WithError: Story = {
  tags: ['!dev'],
  args: { defaultValue: [], error: 'Pick at least one day' },
};
export const PressedHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button[data-value="1"]'] } },
};
export const UnpressedHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button[data-value="2"]'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button[data-value="1"]'] } },
};
