import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { SegmentedControl } from '@/components/molecules/segmented-control';

// A typed decorator: an inline one would make Storybook infer the union props as never.
const column: Decorator = (Story) => (
  <div className="w-full max-w-80">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/SegmentedControl',
  component: SegmentedControl,
  tags: ['beta'],
  args: {
    'aria-label': 'Period',
    defaultValue: 'week',
    options: [
      { value: 'week', label: 'Week' },
      { value: 'month', label: 'Month' },
      { value: 'year', label: 'Year' },
    ],
  },
} satisfies Meta<typeof SegmentedControl>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Language: Story = {
  tags: ['!dev'],
  args: {
    'aria-label': 'Language',
    defaultValue: 'es',
    size: 'sm',
    options: [
      { value: 'es', label: 'ES', ariaLabel: 'Español', lang: 'es' },
      { value: 'en', label: 'EN', ariaLabel: 'English', lang: 'en' },
    ],
  },
};
export const FourOptions: Story = {
  tags: ['!dev'],
  args: {
    'aria-label': 'View',
    defaultValue: 'day',
    options: [
      { value: 'day', label: 'Day' },
      { value: 'week', label: 'Week' },
      { value: 'month', label: 'Month' },
      { value: 'year', label: 'Year' },
    ],
  },
};
export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const FullWidth: Story = {
  tags: ['!dev'],
  decorators: [column],
};
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button[value="month"]'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button[data-state="checked"]'] } },
};
