import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Link } from '@/components/atoms/link';
import { ChipGroup } from '@/components/molecules/chip-group';
import { FormField } from '@/components/molecules/form-field';
import { Banner } from '@/components/molecules/banner';
import { StopwatchStopSheet } from '@/components/organisms/stopwatch-stop-sheet';

const moments = [
  { value: 'morning', label: 'Morning' },
  { value: 'afternoon', label: 'Afternoon' },
  { value: 'night', label: 'Night' },
];

const note = (
  <FormField
    type="multiline"
    label="Note"
    helper="What you did, for your own record"
    placeholder="Read two chapters before work"
    maxLength={280}
    counterLabel={(length, max) => `${length} of ${max} characters`}
    errorMessages={{ valueMissing: 'Fill in this field' }}
  />
);

// A typed decorator: an inline one would make Storybook infer the union props as never.
// The frame takes the width it is given, up to the card plus its padding, so a narrow screen
// shrinks the card instead of clipping it.
const padding: Decorator = (Story, { args }) => (
  <div className={args.inline === 'modal' ? 'w-full max-w-124 p-2' : 'w-full max-w-84 p-2'}>
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews render the card in place (`inline`): several modal sheets cannot share one page.
const meta = {
  title: 'Organisms/StopwatchStopSheet',
  component: StopwatchStopSheet,
  tags: ['beta'],
  args: {
    open: true,
    inline: 'sheet',
    title: 'Log the run',
    closeLabel: 'Close',
    measured: 'You timed 23 minutes of Read.',
    minutes: 23,
    minutesLabel: 'Minutes to log',
    minutesLabels: {
      decrease: 'Subtract a minute',
      increase: 'Add a minute',
      minimumReached: 'A log takes at least 1 minute',
      maximumReached: '1440 minutes is the most one run can log',
    },
    minutesValueText: (formatted, value) => `${formatted} ${value === 1 ? 'minute' : 'minutes'}`,
    locale: 'en',
    saveLabel: 'Save',
    cancelLabel: 'Back',
    onClose: () => undefined,
    onMinutesChange: () => undefined,
    onSave: () => undefined,
    children: note,
  },
  argTypes: {
    banner: { control: false },
    children: { control: false },
    minutesLabels: { control: false },
    minutesValueText: { control: false },
  },
  decorators: [padding],
} satisfies Meta<typeof StopwatchStopSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Modal: Story = { tags: ['!dev'], args: { inline: 'modal' } };
export const MinutesOnly: Story = { tags: ['!dev'], args: { children: undefined } };
export const WithMoment: Story = {
  tags: ['!dev'],
  args: {
    children: (
      <>
        <ChipGroup label="Moment" options={moments} defaultValue="morning" />
        {note}
      </>
    ),
  },
};
export const Saving: Story = {
  tags: ['!dev'],
  args: { saving: true, savingReason: 'Saving the log' },
};
export const SaveBlocked: Story = {
  tags: ['!dev'],
  args: {
    saveDisabled: true,
    saveDisabledReason: 'The run was closed on another device',
    banner: (
      <Banner
        tone="error"
        title="This run is already closed"
        dismissLabel="Dismiss"
        action={
          <Link href="#today" variant="standalone">
            Go to Today
          </Link>
        }
      >
        It was stopped on another device. Its log is on Today.
      </Banner>
    ),
  },
};
