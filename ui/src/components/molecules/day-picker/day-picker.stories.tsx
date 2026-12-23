import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { DayPicker, type DayPickerDayLabels } from '@/components/molecules/day-picker';

const englishLabels: DayPickerDayLabels = [
  { letter: 'Mo', name: 'Monday' },
  { letter: 'Tu', name: 'Tuesday' },
  { letter: 'We', name: 'Wednesday' },
  { letter: 'Th', name: 'Thursday' },
  { letter: 'Fr', name: 'Friday' },
  { letter: 'Sa', name: 'Saturday' },
  { letter: 'Su', name: 'Sunday' },
];

// A typed decorator: an inline one would make Storybook infer the union props as never. The row
// takes the width of its circles, so the preview centres it, and never more than the preview, so
// the circles still shrink in a narrow one, as they do in a narrow column.
const width: Decorator = (Story) => (
  <div className="w-fit max-w-full">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/DayPicker',
  component: DayPicker,
  tags: ['beta'],
  args: {
    label: 'Días',
    locale: 'es-CO',
    defaultValue: [1, 3, 5],
  },
  decorators: [width],
} satisfies Meta<typeof DayPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Weekdays: Story = {
  tags: ['!dev'],
  args: { defaultValue: [1, 2, 3, 4, 5] },
};

export const Single: Story = {
  tags: ['!dev'],
  args: { label: 'Día de la semana', selectionMode: 'single', defaultValue: 2 },
};

export const SingleEmpty: Story = {
  tags: ['!dev'],
  args: { label: 'Día de la semana', selectionMode: 'single', defaultValue: null },
};

export const SundayFirst: Story = {
  tags: ['!dev'],
  args: { label: 'Days', locale: 'en-US', weekStart: 7, defaultValue: [6, 7] },
};

export const SaturdayFirst: Story = {
  tags: ['!dev'],
  args: { weekStart: 6, defaultValue: [6, 7] },
};

export const OwnLabels: Story = {
  tags: ['!dev'],
  args: { label: 'Days', dayLabels: englishLabels, defaultValue: [1, 2, 3, 4, 5] },
};

export const WithError: Story = {
  tags: ['!dev'],
  args: { defaultValue: [], error: 'Elige al menos un día' },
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
