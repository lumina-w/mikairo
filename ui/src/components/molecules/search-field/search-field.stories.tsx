import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { SearchField } from '@/components/molecules/search-field';

// A typed decorator: an inline one would make Storybook infer the union props as never.
const column: Decorator = (Story) => (
  <div className="w-full max-w-80">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/SearchField',
  component: SearchField,
  tags: ['beta'],
  args: {
    label: 'Search habits',
    placeholder: 'Reading',
    clearLabel: 'Clear search',
  },
  argTypes: { onValueChange: { control: false } },
  decorators: [column],
} satisfies Meta<typeof SearchField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Filled: Story = { tags: ['!dev'], args: { defaultValue: 'Read' } };
export const WithResults: Story = {
  tags: ['!dev'],
  args: { defaultValue: 'Read', resultsLabel: '3 habits found' },
};
export const NoResults: Story = {
  tags: ['!dev'],
  args: { defaultValue: 'Yoga', resultsLabel: 'No habits match Yoga' },
};
export const Calendar: Story = {
  tags: ['!dev'],
  args: {
    label: 'Search events',
    placeholder: 'Team meeting',
    defaultValue: 'Gym',
    resultsLabel: '2 series found',
  },
};
export const LabelHidden: Story = { tags: ['!dev'], args: { labelHidden: true } };
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Searching needs a connection' },
};
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['div:has(> input)'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['input'] } },
};
export const ClearHover: Story = {
  tags: ['!dev'],
  args: { defaultValue: 'Read' },
  parameters: { pseudo: { hover: ['button[aria-label="Clear search"]'] } },
};
