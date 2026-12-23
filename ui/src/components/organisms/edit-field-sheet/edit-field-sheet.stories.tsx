import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { RefreshCw } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Banner } from '@/components/molecules/banner';
import { FormField } from '@/components/molecules/form-field';
import { SelectField } from '@/components/molecules/select-field';
import { WeekStartPreview } from '@/components/molecules/week-start-preview';
import { EditFieldSheet } from '@/components/organisms/edit-field-sheet';

const name = (
  <FormField
    label="Name"
    helper="How Mi Kairo greets you"
    placeholder="Ana"
    defaultValue="Ana"
    required
    maxLength={80}
    counterLabel={(length, max) => `${length} of ${max} characters`}
    errorMessages={{ valueMissing: 'Write your name' }}
  />
);

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(
  (day, index) => ({ value: String(index), label: day }),
);

// A typed decorator: an inline one would make Storybook infer the union props as never.
const padding: Decorator = (Story) => (
  <div className="w-full p-2">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews render the card in place (`inline`): several modal sheets cannot share one page.
const meta = {
  title: 'Organisms/EditFieldSheet',
  component: EditFieldSheet,
  tags: ['beta'],
  args: {
    open: true,
    inline: 'sheet',
    title: 'Name',
    closeLabel: 'Close',
    saveLabel: 'Save',
    cancelLabel: 'Cancel',
    onClose: () => undefined,
    onSave: () => undefined,
    children: name,
  },
  argTypes: { banner: { control: false }, children: { control: false } },
  decorators: [padding],
} satisfies Meta<typeof EditFieldSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Modal: Story = { tags: ['!dev'], args: { inline: 'modal' } };
export const WeekStart: Story = {
  tags: ['!dev'],
  args: {
    title: 'Week start day',
    description: 'The current week ends the day before the new start day.',
    children: (
      <>
        <SelectField
          label="Weeks start on"
          labels={{ empty: 'No day matches' }}
          placeholder="Choose a day"
          options={days}
          defaultValue="5"
        />
        <WeekStartPreview
          transition={{
            label: 'Transition week',
            range: 'Monday 14 to Friday 18 December',
            length: '5 days',
            days: ['M', 'T', 'W', 'T', 'F'].map((letter, index) => ({
              letter,
              today: index === 2,
            })),
          }}
          firstWeek={{
            label: 'First new week',
            range: 'Saturday 19 to Friday 25 December',
            length: '7 days',
            days: ['S', 'S', 'M', 'T', 'W', 'T', 'F'].map((letter) => ({ letter })),
          }}
          note="Weeks that already ended keep their results, coins and reports."
        />
      </>
    ),
  },
};
export const Saving: Story = {
  tags: ['!dev'],
  args: { saving: true, savingReason: 'Saving your name' },
};
export const Offline: Story = {
  tags: ['!dev'],
  args: { saveDisabled: true, saveDisabledReason: 'You are offline. Connect to save.' },
};
export const Conflict: Story = {
  tags: ['!dev'],
  args: {
    banner: (
      <Banner
        tone="warning"
        title="It changed on another device"
        dismissLabel="Dismiss"
        action={
          <Button variant="secondary" size="sm" icon={RefreshCw}>
            Load the new value
          </Button>
        }
      >
        Load the new value, then make your change again.
      </Banner>
    ),
  },
};
