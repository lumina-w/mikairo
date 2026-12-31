import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { SelectField, type SelectFieldOption } from '@/components/molecules/select-field';

const languages: SelectFieldOption[] = [
  { value: 'en', label: 'English', lang: 'en' },
  { value: 'es', label: 'Español', lang: 'es' },
];

const timezones: SelectFieldOption[] = [
  { value: 'America/Bogota', label: 'Bogotá', description: 'UTC-5', group: 'America' },
  {
    value: 'America/Mexico_City',
    label: 'Ciudad de México',
    description: 'UTC-6',
    group: 'America',
  },
  { value: 'America/New_York', label: 'New York', description: 'UTC-5', group: 'America' },
  { value: 'Europe/Madrid', label: 'Madrid', description: 'UTC+1', group: 'Europe' },
  { value: 'Europe/London', label: 'London', description: 'UTC+0', group: 'Europe' },
];

const weekDays: SelectFieldOption[] = [
  { value: '0', label: 'Monday' },
  { value: '6', label: 'Sunday' },
  { value: '5', label: 'Saturday', disabled: true, disabledReason: 'Not available yet' },
];

const timezoneLabels = {
  empty: 'No timezone matches',
  filter: 'Search timezone',
  loading: 'Loading…',
  results: (count: number) => (count === 1 ? '1 timezone' : `${count} timezones`),
};

// A field is as wide as a form column. Typed on its own: inferred inline, the unions of the props
// collapse the story args to never.
const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-72">
    <Story />
  </div>
);
// The open list floats below the field, so these previews reserve its room.
const withRoom: Decorator = (Story) => (
  <div className="w-full max-w-72 pb-64">
    <Story />
  </div>
);

const withMoreRoom: Decorator = (Story) => (
  <div className="w-full max-w-72 pb-96">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/SelectField',
  component: SelectField,
  tags: ['beta'],
  args: {
    label: 'Language',
    labels: { empty: 'No language matches' },
    options: languages,
    placeholder: 'Choose a language',
  },
  argTypes: { options: { control: false }, labels: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof SelectField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Chosen: Story = { tags: ['!dev'], args: { defaultValue: 'es' } };
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['[role=combobox]'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['[role=combobox]'] } },
};
export const Open: Story = {
  tags: ['!dev'],
  args: { defaultOpen: true, defaultValue: 'en' },
  decorators: [withRoom],
};
export const WithHint: Story = {
  tags: ['!dev'],
  args: { hint: 'The app and its emails use this language' },
};
export const Required: Story = { tags: ['!dev'], args: { required: true } };
export const Optional: Story = { tags: ['!dev'], args: { optionalLabel: '(optional)' } };
export const Invalid: Story = {
  tags: ['!dev'],
  args: {
    required: true,
    hint: 'The app and its emails use this language',
    error: 'Choose a language to continue',
  },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: 'es',
    disabled: true,
    disabledReason: 'Your organization sets the language',
  },
};
export const DisabledOption: Story = {
  tags: ['!dev'],
  args: {
    label: 'Week starts on',
    labels: { empty: 'No day matches' },
    options: weekDays,
    placeholder: 'Choose a day',
    defaultOpen: true,
    defaultValue: '0',
  },
  decorators: [withRoom],
};
export const Grouped: Story = {
  tags: ['!dev'],
  args: {
    label: 'Timezone',
    labels: timezoneLabels,
    options: timezones,
    placeholder: 'Choose a timezone',
    defaultOpen: true,
    defaultValue: 'America/Bogota',
  },
  decorators: [withMoreRoom],
};
export const Filterable: Story = {
  tags: ['!dev'],
  args: {
    filterable: true,
    label: 'Timezone',
    labels: timezoneLabels,
    options: timezones.map((option) => ({ ...option, group: undefined })),
    placeholder: 'Choose a timezone',
    defaultOpen: true,
  },
  decorators: [withMoreRoom],
};
export const Loading: Story = {
  tags: ['!dev'],
  args: {
    label: 'Timezone',
    labels: timezoneLabels,
    loading: true,
    options: [],
    placeholder: 'Choose a timezone',
    defaultOpen: true,
  },
  decorators: [withRoom],
};
export const Empty: Story = {
  tags: ['!dev'],
  args: {
    label: 'Timezone',
    labels: timezoneLabels,
    options: [],
    placeholder: 'Choose a timezone',
    defaultOpen: true,
  },
  decorators: [withRoom],
};
