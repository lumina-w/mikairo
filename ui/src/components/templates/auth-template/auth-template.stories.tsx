import type { Meta, StoryObj } from '@storybook/react-vite';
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
import { deviceFrame } from '@/foundations/desktop-frame';

const errorMessages = {
  valueMissing: 'Fill in this field',
  typeMismatch: 'Enter an email like name@example.com',
};

const signInForm = (
  <Stack as="form" gap={4} noValidate aria-label="Sign in">
    <ProviderButton provider="google" fullWidth>
      Continue with Google
    </ProviderButton>
    <LabeledDivider label="or" />
    <FormField
      type="email"
      name="email"
      label="Email"
      helper="The email you signed up with"
      placeholder="name@example.com"
      errorMessages={errorMessages}
      autoComplete="email"
      required
    />
    <FormField
      type="password"
      name="password"
      label="Password"
      revealLabel="Show password"
      helper="The password of your account"
      placeholder="Your password"
      errorMessages={errorMessages}
      autoComplete="current-password"
      required
    />
    <Link href="#forgot" variant="standalone">
      Forgot your password?
    </Link>
    <Button type="submit" icon={LogIn} fullWidth>
      Sign in
    </Button>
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
    className: 'h-full',
  },
  argTypes: {
    banner: { control: false },
    children: { control: false },
    footer: { control: false },
  },
  decorators: [deviceFrame('h-160 w-90 overflow-hidden border border-border')],
} satisfies Meta<typeof AuthTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

// A 1280 px wide screen, scaled to the width of the docs column.
export const Desktop: Story = {
  tags: ['!dev'],
  parameters: { desktop: true },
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
