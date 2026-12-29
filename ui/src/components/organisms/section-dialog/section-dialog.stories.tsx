import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArrowRight } from 'lucide-react';
import { FormField } from '@/components/molecules/form-field/form-field';
import { Banner } from '@/components/molecules/banner/banner';
import { SectionDialog, type SectionDialogEdit } from '@/components/organisms/section-dialog';

const edit: SectionDialogEdit = {
  title: 'Edit profile',
  editLabel: 'Edit',
  saveLabel: 'Save',
  cancelLabel: 'Cancel',
  onEdit: () => undefined,
  onSave: () => undefined,
  onCancel: () => undefined,
  children: (
    <>
      <FormField
        label="Name"
        placeholder="Your name"
        defaultValue="Ana Torres"
        maxLength={80}
        counterLabel={(length, max) => `${String(length)} of ${String(max)}`}
        required
        errorMessages={{ valueMissing: 'Write your name.' }}
      />
      <FormField
        label="Email"
        type="email"
        placeholder="you@example.com"
        defaultValue="ana@example.com"
        required
        errorMessages={{ valueMissing: 'Write your email.', typeMismatch: 'Check the email.' }}
      />
    </>
  ),
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews render the card in place (`inline`): several modal dialogs cannot share one page.
const meta = {
  title: 'Organisms/SectionDialog',
  component: SectionDialog,
  tags: ['beta'],
  args: {
    open: true,
    inline: true,
    title: 'Profile',
    closeLabel: 'Close',
    onClose: () => undefined,
    facts: [
      { label: 'Name', value: 'Ana Torres' },
      { label: 'Email', value: 'ana@example.com' },
      { label: 'Birth date', value: '4 March 1995' },
    ],
    edit,
  },
  argTypes: {
    banner: { control: false },
    details: { control: false },
    edit: { control: false },
    facts: { control: false },
    media: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="p-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SectionDialog>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
export const Edit: Story = { tags: ['!dev'], args: { mode: 'edit' } };
export const ReadOnly: Story = { tags: ['!dev'], args: { edit: undefined } };
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
export const Saving: Story = {
  tags: ['!dev'],
  args: { mode: 'edit', edit: { ...edit, savingReason: 'Saving your profile' } },
};
export const SaveBlocked: Story = {
  tags: ['!dev'],
  args: { mode: 'edit', edit: { ...edit, saveDisabledReason: 'You need a connection to save.' } },
};
export const WithBanner: Story = {
  tags: ['!dev'],
  args: {
    banner: (
      <Banner tone="info" title="Confirm your new email" action={null}>
        Open the link we sent to ana.torres@example.com.
      </Banner>
    ),
  },
};

export const WithActions: Story = {
  tags: ['!dev'],
  args: {
    title: 'You lost your 5 day streak',
    description: 'The day that just closed did not reach the minimum.',
    facts: [
      { label: 'Habit', value: 'Drink water' },
      { label: 'Received', value: '28 December 2026, 6:00' },
    ],
    actions: [
      { variant: 'primary', icon: ArrowRight, label: 'See the habit', onSelect: () => undefined },
    ],
    edit: undefined,
  },
};
