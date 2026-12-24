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
import { DesktopFrame } from '@/foundations/desktop-frame';
import { cn } from '@/lib/cn';

/**
 * The window the page fills, drawn as a visible frame: a phone up to 360 by 640 by default, up to 800 px
 * wide with `parameters.wide` (the tablet column once the card is that wide), and the shared
 * 1280 px screen with `parameters.desktop`. The template lays out by its own width.
 */
const screenFrame: Decorator = (Story, { parameters }) => {
  if (parameters.desktop)
    return (
      <DesktopFrame>
        <Story />
      </DesktopFrame>
    );
  return (
    <div
      className={cn(
        'h-160 overflow-hidden rounded-card border border-border',
        parameters.wide ? 'w-full max-w-200' : 'w-full max-w-90',
      )}
    >
      <Story />
    </div>
  );
};

const errorMessages = {
  valueMissing: 'Fill in this field',
  typeMismatch: 'Enter an email like name@example.com',
};

const signInForm = (
  <Stack as="form" gap={4} noValidate aria-label="Sign in">
    <ProviderButton provider="google">Continue with Google</ProviderButton>
    <LabeledDivider label="or" />
    <FormField
      type="email"
      name="email"
      label="Email"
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
  decorators: [screenFrame],
} satisfies Meta<typeof AuthTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Tablet: Story = { tags: ['!dev'], parameters: { wide: true } };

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

export const DesktopWithBanner: Story = {
  ...WithBanner,
  tags: ['!dev'],
  parameters: { desktop: true },
};

export const SignUp: Story = {
  tags: ['!dev'],
  args: {
    title: 'Create your account',
    subtitle: 'It takes a minute.',
    children: (
      <Stack as="form" gap={4} noValidate aria-label="Create your account">
        <ProviderButton provider="google">Continue with Google</ProviderButton>
        <LabeledDivider label="or" />
        <FormField
          type="email"
          name="email"
          label="Email"
          placeholder="name@example.com"
          errorMessages={errorMessages}
          autoComplete="email"
          required
        />
        <Button type="submit" icon={Send} fullWidth>
          Send the link
        </Button>
      </Stack>
    ),
    footer: (
      <Text variant="bodySm" tone="muted">
        Already have an account? <Link href="#login">Sign in</Link>
      </Text>
    ),
  },
};
