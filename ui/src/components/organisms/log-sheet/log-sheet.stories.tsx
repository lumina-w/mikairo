import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Ellipsis, Pencil, Trash2 } from 'lucide-react';
import { Link } from '@/components/atoms/link';
import { Banner } from '@/components/molecules/banner';
import { ListSection } from '@/components/molecules/list-section';
import { LogRow } from '@/components/molecules/log-row';
import { Menu } from '@/components/molecules/menu';
import { IconButton } from '@/components/atoms/icon-button';
import { LogSheet, type LogSheetNumberField } from '@/components/organisms/log-sheet';

// The frame takes the width it is given, up to the card plus its padding, so a narrow screen
// shrinks the card instead of clipping it.
const inColumn: Decorator = (Story, { args }) => (
  <div className={args.inline === 'modal' ? 'w-full max-w-124 p-2' : 'w-full max-w-84 p-2'}>
    <Story />
  </div>
);

const numberErrors: LogSheetNumberField['errorMessages'] = {
  valueMissing: 'Write an amount.',
  badInput: 'Write a number.',
  rangeUnderflow: 'Write 0 or more.',
  rangeOverflow: 'Write a lower amount.',
};

const distance: LogSheetNumberField = {
  label: 'Distance',
  helper: 'How far you ran.',
  placeholder: '5',
  unit: 'km',
  decimals: 2,
  errorMessages: numberErrors,
};

const time: LogSheetNumberField = {
  label: 'Time',
  helper: 'Optional: how long it took.',
  placeholder: '30',
  unit: 'min',
  errorMessages: numberErrors,
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews render the card in place (`inline`): several modal sheets cannot share one page.
const meta = {
  title: 'Organisms/LogSheet',
  component: LogSheet,
  tags: ['beta'],
  args: {
    open: true,
    inline: 'sheet',
    title: 'Log Drink water',
    description: 'Minimum 1.5 L, target 2 L.',
    closeLabel: 'Close',
    cancelLabel: 'Cancel',
    saveLabel: 'Save',
    locale: 'en-US',
    firstDay: '2026-11-02',
    lastDay: '2026-12-21',
    today: '2026-12-21',
    onClose: () => undefined,
    onSave: () => undefined,
    valueField: {
      label: 'Amount',
      helper: 'How much you drank.',
      placeholder: '250',
      unit: 'ml',
      errorMessages: numberErrors,
    },
    dateField: {
      label: 'Day',
      helper: 'The day the log counts for.',
      placeholder: 'mm/dd/yyyy',
      outOfRangeReason: 'Pick a day from Nov 2 to today.',
      errorMessages: {
        valueMissing: 'Pick a day.',
        badInput: 'Pick a day.',
        rangeUnderflow: 'Pick a day from Nov 2 to today.',
        rangeOverflow: 'Pick a day from Nov 2 to today.',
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
      placeholder: 'With lunch',
      counterLabel: (length: number, max: number) => `${length} of ${max} characters`,
    },
  },
  argTypes: {
    banner: { control: false },
    dateField: { control: false },
    errors: { control: false },
    extraField: { control: false },
    logged: { control: false },
    momentField: { control: false },
    noteField: { control: false },
    shortcutField: { control: false },
    valueField: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof LogSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Modal: Story = { tags: ['!dev'], args: { inline: 'modal' } };

export const WithMoments: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: 250,
    momentField: {
      label: 'Moment of the day',
      noneLabel: 'Any time',
      options: [
        { value: 'morning', label: 'Morning' },
        { value: 'afternoon', label: 'Afternoon' },
        { value: 'evening', label: 'Evening' },
      ],
    },
    defaultMoment: 'afternoon',
  },
};

export const WithShortcuts: Story = {
  tags: ['!dev'],
  args: {
    shortcutField: {
      label: 'Shortcuts',
      options: [
        { value: 1500, label: 'Minimum (1500 ml)' },
        { value: 2000, label: 'Target (2000 ml)' },
        { value: 0, label: 'I did not do it' },
      ],
    },
    defaultValue: 1500,
  },
};

const logActions = (when: string) => (
  <Menu
    label={`Actions for the log of ${when}`}
    items={[
      { value: 'edit', label: 'Edit', icon: Pencil, onSelect: () => undefined },
      {
        value: 'delete',
        label: 'Delete',
        icon: Trash2,
        tone: 'danger',
        onSelect: () => undefined,
      },
    ]}
    trigger={
      <IconButton variant="ghost" icon={Ellipsis} aria-label={`Actions for the log of ${when}`} />
    }
  />
);

export const WithLogs: Story = {
  tags: ['!dev'],
  args: {
    title: 'Log Play guitar',
    description: 'Minimum 10 min, target 20 min.',
    valueField: { ...time, helper: 'How long you played.' },
    defaultValue: 10,
    logged: (
      <ListSection title="Logged today · 10 min" headingLevel="h3">
        <LogRow
          as="li"
          source="stopwatch"
          sourceLabel="Stopwatch"
          value="10 min"
          when="7:40"
          action={logActions('7:40')}
        />
      </ListSection>
    ),
    resultText: (value) => `With this one: ${10 + value} min`,
  },
};

export const WithExtraValue: Story = {
  tags: ['!dev'],
  args: {
    title: 'Log Run',
    description: 'Minimum 3 km, target 5 km.',
    valueField: distance,
    extraField: time,
    defaultValue: 5.2,
    defaultExtraValue: 31,
    defaultNote: 'Around the park',
  },
};

export const ServerErrors: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: 250,
    errors: { date: 'This habit starts on Nov 2. Pick a later day.' },
  },
};

export const Saving: Story = {
  tags: ['!dev'],
  args: { defaultValue: 250, saving: true, savingReason: 'Saving the log' },
};

export const AlreadyLogged: Story = {
  tags: ['!dev'],
  args: {
    title: 'Log Meditate',
    description: 'Once a day.',
    valueField: {
      label: 'Minutes',
      helper: 'How long you meditated.',
      placeholder: '10',
      unit: 'min',
      errorMessages: numberErrors,
    },
    defaultValue: 10,
    banner: (
      <Banner
        tone="warning"
        title="This day is already logged"
        dismissLabel="Dismiss"
        action={
          <Link href="#history" variant="standalone">
            Edit that day’s log
          </Link>
        }
      >
        Meditate takes one log a day.
      </Banner>
    ),
    saveDisabled: true,
    saveDisabledReason: 'This day is already logged.',
  },
};
