import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { CalendarX2, Coins, ListChecks, Target } from 'lucide-react';
import { Banner } from '@/components/molecules/banner';
import { FormField } from '@/components/molecules/form-field';
import { ProviderButton } from '@/components/molecules/provider-button';
import { Link } from '@/components/atoms/link';
import { DeletionSheet } from '@/components/organisms/deletion-sheet';

const errorMessages = {
  valueMissing: 'Fill in this field',
  typeMismatch: 'Enter an email like name@example.com',
};

const confirm = (
  <>
    <FormField
      type="password"
      label="Password"
      revealLabel="Show password"
      helper="Sign in again to confirm it is you"
      placeholder="Your password"
      autoComplete="current-password"
      errorMessages={errorMessages}
      required
    />
    <FormField
      type="email"
      label="Your email"
      helper="Type ana@example.com to confirm"
      placeholder="ana@example.com"
      errorMessages={errorMessages}
      required
    />
  </>
);

// A typed decorator: an inline one would make Storybook infer the union props as never.
const padding: Decorator = (Story) => (
  <div className="p-2">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews render the card in place (`inline`): several modal sheets cannot share one page.
const meta = {
  title: 'Organisms/DeletionSheet',
  component: DeletionSheet,
  tags: ['beta'],
  args: {
    open: true,
    inline: 'sheet',
    title: 'Delete your account?',
    description: 'It closes now and is deleted for good after 7 days.',
    closeLabel: 'Close',
    items: [
      {
        icon: ListChecks,
        title: 'Habits and logs',
        description: 'Every habit, log, session and report.',
      },
      { icon: Target, title: 'Goals', description: 'Your goals with their metrics and readings.' },
      { icon: Coins, title: 'Coins and milestones', description: 'Your balance and your rewards.' },
      {
        icon: CalendarX2,
        title: 'Calendar connection',
        description: 'Mi Kairo stops reading your Google Calendar.',
      },
    ],
    exportFirst: { label: 'Export first', onClick: () => undefined },
    deleteLabel: 'Delete account',
    cancelLabel: 'Keep my account',
    onClose: () => undefined,
    onDelete: () => undefined,
    children: confirm,
  },
  argTypes: {
    banner: { control: false },
    children: { control: false },
    exportFirst: { control: false },
    items: { control: false },
  },
  decorators: [padding],
} satisfies Meta<typeof DeletionSheet>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Modal: Story = { tags: ['!dev'], args: { inline: 'modal' } };
export const GoogleAccount: Story = {
  tags: ['!dev'],
  args: {
    children: (
      <>
        <ProviderButton provider="google" fullWidth>
          Sign in again with Google
        </ProviderButton>
        <FormField
          type="email"
          label="Your email"
          helper="Type ana@example.com to confirm"
          placeholder="ana@example.com"
          errorMessages={errorMessages}
          required
        />
      </>
    ),
  },
};
export const WithoutExport: Story = { tags: ['!dev'], args: { exportFirst: undefined } };
export const Blocked: Story = {
  tags: ['!dev'],
  args: { deleteDisabled: true, deleteDisabledReason: 'Type your email to confirm' },
};
export const Deleting: Story = {
  tags: ['!dev'],
  args: { deleting: true, deletingReason: 'Deleting your account' },
};
export const WrongPassword: Story = {
  tags: ['!dev'],
  args: {
    banner: (
      <Banner
        tone="error"
        title="That password is not right"
        dismissLabel="Dismiss"
        action={
          <Link href="#forgot" variant="standalone">
            Forgot your password?
          </Link>
        }
      >
        Check it and try again. Your account has not changed.
      </Banner>
    ),
  },
};
