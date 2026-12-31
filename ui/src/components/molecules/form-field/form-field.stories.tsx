import type { Meta, StoryObj } from '@storybook/react-vite';
import { Plus } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { FormField } from '@/components/molecules/form-field';

const counterLabel = (length: number, maxLength: number) => `${length} of ${maxLength} characters`;
const errorMessages = {
  valueMissing: 'Fill in this field',
  typeMismatch: 'Enter an email like name@example.com',
  patternMismatch: 'Enter an email like name@example.com',
  badInput: 'Enter a whole number',
  rangeUnderflow: 'Enter a higher value',
  rangeOverflow: 'Enter a lower value',
  stepMismatch: 'Enter a whole number',
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const calendar = {
  labels: {
    open: 'Choose a date',
    chooseMonth: 'Choose a month',
    chooseYear: 'Choose a year',
    previousMonth: 'Previous month',
    nextMonth: 'Next month',
    previousYear: 'Previous year',
    nextYear: 'Next year',
    previousYears: 'Previous years',
    nextYears: 'Next years',
    today: 'Today',
    clear: 'Clear',
  },
  locale: 'en',
  today: '2026-12-19',
};

const clock = {
  labels: {
    open: 'Choose a time',
    hours: 'Hours',
    minutes: 'Minutes',
    period: 'AM or PM',
  },
  locale: 'en',
};

const meta = {
  title: 'Molecules/FormField',
  component: FormField,
  tags: ['beta'],
  args: {
    label: 'Habit name',
    helper: 'A short name you will recognise on Today',
    placeholder: 'Morning reading',
    maxLength: 40,
    counterLabel,
    errorMessages,
  },
  argTypes: { counterLabel: { control: false }, errorMessages: { control: false } },
} satisfies Meta<typeof FormField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Email: Story = {
  tags: ['!dev'],
  args: {
    type: 'email',
    label: 'Email',
    helper: 'Use the email you sign in with',
    placeholder: 'name@example.com',
    autoComplete: 'email',
    maxLength: 254,
    counterLabel: undefined,
    required: true,
  },
};
export const Password: Story = {
  tags: ['!dev'],
  args: {
    type: 'password',
    label: 'Password',
    helper: 'At least 8 characters',
    placeholder: 'Your password',
    autoComplete: 'current-password',
    maxLength: 128,
    counterLabel: undefined,
    revealLabel: 'Show password',
    defaultValue: 'river-lamp-42',
    required: true,
  },
};
export const NumberType: Story = {
  name: 'Number',
  tags: ['!dev'],
  args: {
    type: 'number',
    label: 'Minimum',
    helper: 'The least that still counts, in pages',
    placeholder: '10',
    min: 1,
    max: 999,
    maxLength: undefined,
    counterLabel: undefined,
    required: true,
  },
};
export const DateType: Story = {
  name: 'Date',
  tags: ['!dev'],
  args: {
    type: 'date',
    calendar,
    label: 'Start date',
    helper: 'The first day the habit counts',
    placeholder: 'dd/mm/yyyy',
    maxLength: undefined,
    counterLabel: undefined,
  },
};
export const Time: Story = {
  tags: ['!dev'],
  args: {
    type: 'time',
    clock,
    label: 'Reminder',
    helper: 'When to remind you on the days it is due',
    placeholder: '08:00',
    maxLength: undefined,
    counterLabel: undefined,
  },
};
export const Multiline: Story = {
  tags: ['!dev'],
  args: {
    type: 'multiline',
    label: 'Note',
    helper: 'What you did, for your own record',
    placeholder: 'Read two chapters before work',
    maxLength: 280,
  },
};

export const Required: Story = { tags: ['!dev'], args: { required: true } };
export const Optional: Story = { tags: ['!dev'], args: { optionalLabel: '(optional)' } };
export const NoHelper: Story = {
  tags: ['!dev'],
  args: { ...Email.args, helper: undefined, defaultValue: undefined },
};
export const Filled: Story = { tags: ['!dev'], args: { defaultValue: 'Morning reading' } };
export const Invalid: Story = {
  tags: ['!dev'],
  args: { ...Email.args, defaultValue: 'ana@', error: 'Enter an email like name@example.com' },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    ...Email.args,
    defaultValue: 'ana@example.com',
    disabled: true,
    disabledReason: 'Your email cannot change here',
  },
};
export const ReadOnly: Story = {
  tags: ['!dev'],
  args: {
    ...Email.args,
    defaultValue: 'ana@example.com',
    readOnly: true,
    readOnlyReason: 'Your email comes from your Google account',
  },
};

export const WithAction: Story = {
  name: 'With action',
  tags: ['!dev'],
  args: {
    type: 'time',
    clock,
    label: 'Reminder',
    helper: 'When to remind you on the days it is due',
    placeholder: '08:00',
    maxLength: undefined,
    counterLabel: undefined,
    action: (
      <Button variant="secondary" icon={Plus}>
        Add reminder
      </Button>
    ),
  },
};

export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['div:has(> input)'] } },
};
export const Focus: Story = { tags: ['!dev'], parameters: { pseudo: { focusVisible: ['input'] } } };
// A disabled date field leaves out the button that opens the Calendar.
export const DisabledDate: Story = {
  tags: ['!dev'],
  args: {
    ...DateType.args,
    defaultValue: '2026-12-22',
    disabled: true,
    disabledReason: 'The start date cannot change once the habit has logs',
  },
};

// The open panel floats below the field, so these previews reserve its room.
export const DatePickerOpen: Story = {
  name: 'Date picker open',
  tags: ['!dev'],
  args: {
    type: 'date',
    calendar: { ...calendar, defaultOpen: true },
    label: 'Start date',
    helper: 'The first day the habit counts',
    placeholder: 'dd/mm/yyyy',
    defaultValue: '2026-12-09',
    maxLength: undefined,
    counterLabel: undefined,
  },
  decorators: [(Story) => <div className="w-full max-w-80 pb-[23rem]">{Story()}</div>],
};
export const TimePickerOpen: Story = {
  name: 'Time picker open',
  tags: ['!dev'],
  args: {
    type: 'time',
    clock: { ...clock, defaultOpen: true },
    label: 'Reminder',
    helper: 'When to remind you on the days it is due',
    placeholder: '08:00',
    defaultValue: '08:30',
    maxLength: undefined,
    counterLabel: undefined,
  },
  decorators: [(Story) => <div className="pb-[15rem]">{Story()}</div>],
};
