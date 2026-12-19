import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { LogIn, Send } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Link } from '@/components/atoms/link';
import { Stack } from '@/components/atoms/stack';
import { Text } from '@/components/atoms/text';
import { Banner } from '@/components/molecules/banner';
import { FormField } from '@/components/molecules/form-field';
import { LabeledDivider } from '@/components/molecules/labeled-divider';
import { ProviderButton } from '@/components/molecules/provider-button';
import { SegmentedControl } from '@/components/molecules/segmented-control';
import { AuthTemplate } from '@/components/templates/auth-template';

const counterLabel = (length: number, maxLength: number) => `${length} of ${maxLength} characters`;

const errorMessages = {
  valueMissing: 'Fill in this field',
  typeMismatch: 'Enter an email like name@example.com',
};

const signInForm = (
  <Stack as="form" gap={4} noValidate aria-label="Sign in">
    <FormField
      type="email"
      name="email"
      label="Email"
      helper="The email you signed up with"
      placeholder="name@example.com"
      errorMessages={errorMessages}
      autoComplete="email"
      maxLength={254}
      counterLabel={counterLabel}
      required
    />
    <FormField
      type="password"
      name="password"
      label="Password"
      revealLabel="Show password"
      helper="At least 12 characters"
      placeholder="Your password"
      errorMessages={errorMessages}
      autoComplete="current-password"
      maxLength={128}
      counterLabel={counterLabel}
      required
    />
    <Link href="#forgot">Forgot your password?</Link>
    <Button type="submit" icon={LogIn} fullWidth>
      Sign in
    </Button>
    <LabeledDivider label="or" />
    <ProviderButton provider="google" fullWidth>
      Continue with Google
    </ProviderButton>
  </Stack>
);

const signInFooter = (
  <>
    <Text variant="bodySm" tone="muted">
      Don&apos;t have an account? <Link href="#register">Create one</Link>
    </Text>
    <SegmentedControl
      aria-label="Language"
      size="sm"
      defaultValue="en"
      options={[
        { value: 'es', label: 'ES', ariaLabel: 'Español', lang: 'es' },
        { value: 'en', label: 'EN', ariaLabel: 'English', lang: 'en' },
      ]}
    />
  </>
);

/** A phone-wide page, short enough for a documentation preview. */
const phone: Decorator = (Story) => (
  <div className="w-80">
    <Story />
  </div>
);

/** A 1066 px wide page shown at 0.3 of its size, 320 px like the phone previews. */
const wide: Decorator = (Story) => (
  <div className="w-[1066px] overflow-hidden" style={{ zoom: 0.3 }}>
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Templates/AuthTemplate',
  component: AuthTemplate,
  tags: ['beta'],
  args: {
    productName: 'Mi Kairo',
    tagline: 'Small habits, every day, on your own calendar.',
    title: 'Sign in',
    subtitle: 'Use your email or your Google account.',
    children: signInForm,
    footer: signInFooter,
    className: 'min-h-0',
  },
  argTypes: {
    banner: { control: false },
    children: { control: false },
    footer: { control: false },
  },
  decorators: [phone],
} satisfies Meta<typeof AuthTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

// Shown at a third of its size, real controls would fall below the 24 px target size, so the
// wide preview stands the form in with text: it only shows where the brand panel goes.
export const Wide: Story = {
  tags: ['!dev'],
  decorators: [wide],
  args: {
    children: (
      <Text variant="body" tone="muted">
        The form of the screen goes here.
      </Text>
    ),
    footer: undefined,
  },
};

export const WithBanner: Story = {
  tags: ['!dev'],
  args: {
    banner: (
      <Banner
        tone="warning"
        title="Verify your email first"
        dismissLabel="Dismiss"
        action={
          <Button variant="secondary" size="sm" icon={Send}>
            Resend verification
          </Button>
        }
      >
        We sent a link to ana@example.com. Open it to sign in.
      </Banner>
    ),
  },
};

export const NoSubtitle: Story = {
  tags: ['!dev'],
  args: { subtitle: undefined, title: 'Check your inbox', footer: undefined },
};
