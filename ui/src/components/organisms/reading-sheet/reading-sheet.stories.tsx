import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Link } from '@/components/atoms/link';
import { Banner } from '@/components/molecules/banner';
import { ReadingSheet } from '@/components/organisms/reading-sheet';

// The frame takes the width it is given, up to the card plus its padding, so a narrow screen
// shrinks the card instead of clipping it.
const inColumn: Decorator = (Story, { args }) => (
  <div className={args.inline === 'modal' ? 'w-full max-w-124 p-2' : 'w-full max-w-84 p-2'}>
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews render the card in place (`inline`): several modal sheets cannot share one page.
const meta = {
  title: 'Organisms/ReadingSheet',
  component: ReadingSheet,
  tags: ['beta'],
  args: {
    open: true,
    inline: 'sheet',
    title: 'Add a value to Weight',
    description: 'Minimum 75 kg, target 70 kg.',
    closeLabel: 'Close',
    cancelLabel: 'Cancel',
    saveLabel: 'Save',
    locale: 'en-US',
    firstDay: '2026-12-01',
    deadline: '2026-12-31',
    today: '2026-12-21',
    onClose: () => undefined,
    onSave: () => undefined,
    valueField: {
      label: 'Value',
      helper: 'Your weight that morning.',
      placeholder: '72',
      unit: 'kg',
      errorMessages: {
        valueMissing: 'Write a value.',
        badInput: 'Write a whole number.',
        rangeUnderflow: 'Write 0 or more.',
        rangeOverflow: 'Write a lower value.',
      },
    },
    dateField: {
      label: 'Day',
      helper: 'One value per day: a new one replaces that day’s.',
      placeholder: 'mm/dd/yyyy',
      outOfRangeReason: 'Pick a day from Dec 1 to today.',
      errorMessages: {
        valueMissing: 'Pick a day.',
        badInput: 'Pick a day.',
        rangeUnderflow: 'Pick a day from Dec 1 to today.',
        rangeOverflow: 'Pick a day from Dec 1 to today.',
      },
      calendar: {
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
        },
      },
    },
    noteField: {
      label: 'Note',
      helper: 'Optional, for your own record.',
      placeholder: 'After the holidays',
      counterLabel: (length: number, max: number) => `${length} of ${max} characters`,
    },
  },
  argTypes: {
    banner: { control: false },
    dateField: { control: false },
    errors: { control: false },
    noteField: { control: false },
    valueField: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof ReadingSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Modal: Story = { tags: ['!dev'], args: { inline: 'modal' } };

export const Filled: Story = {
  tags: ['!dev'],
  args: { defaultValue: 74, defaultDate: '2026-12-20', defaultNote: 'After the trip' },
};

export const Percentage: Story = {
  tags: ['!dev'],
  args: {
    title: 'Add a value to Body fat',
    description: 'Minimum 22%, target 20%.',
    valueField: {
      label: 'Value',
      helper: 'From your scale that morning.',
      placeholder: '23',
      unit: '%',
      max: 100,
      errorMessages: {
        valueMissing: 'Write a value.',
        badInput: 'Write a whole number.',
        rangeUnderflow: 'Write 0 or more.',
        rangeOverflow: 'Write 100 or less.',
      },
    },
  },
};

export const FilledPercentage: Story = {
  tags: ['!dev'],
  args: { ...Percentage.args, defaultValue: 23, defaultNote: 'Measured after the run' },
};

export const ServerErrors: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: 74,
    errors: { date: 'The goal ended on Dec 31. Pick an earlier day.' },
  },
};

export const SaveDisabled: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: 74,
    saveDisabled: true,
    saveDisabledReason: 'You are offline. Connect to save it.',
  },
};

export const Saving: Story = {
  tags: ['!dev'],
  args: { defaultValue: 74, saving: true, savingReason: 'Saving the value' },
};

export const GoalClosed: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: 74,
    banner: (
      <Banner
        tone="error"
        title="This goal is closed"
        dismissLabel="Dismiss"
        action={
          <Link href="#goal" variant="standalone">
            See the result
          </Link>
        }
      >
        Its values no longer change.
      </Banner>
    ),
    saveDisabled: true,
    saveDisabledReason: 'This goal is closed.',
  },
};
