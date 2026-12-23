import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { CalendarDays, ChevronRight, RefreshCw } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { Banner } from '@/components/molecules/banner';
import { RadioCardGroup } from '@/components/molecules/radio-card-group';
import { OnboardingTemplate } from '@/components/templates/onboarding-template';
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

const intent = (
  <RadioCardGroup
    legend="What do you want to do?"
    legendHidden
    name="intent"
    defaultValue="build"
    options={[
      { value: 'build', label: 'Build habits', description: 'Start doing something every day.' },
      { value: 'quit', label: 'Quit habits', description: 'Stop doing something that hurts.' },
      { value: 'both', label: 'Both', description: 'Build some and quit others.' },
    ]}
  />
);

const continueAction = (
  <Button type="submit" icon={ChevronRight} fullWidth>
    Continue
  </Button>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Templates/OnboardingTemplate',
  component: OnboardingTemplate,
  tags: ['beta'],
  args: {
    productName: 'Mi Kairo',
    tagline: 'Small habits, every day, on your own calendar.',
    title: 'What do you want to do?',
    subtitle: 'We use it to suggest where to start.',
    progress: { step: 4, total: 12, label: 'Step 4 of 12', name: 'Onboarding progress' },
    back: { label: 'Back', onBack: () => undefined },
    onSubmit: (event) => event.preventDefault(),
    children: intent,
    actions: continueAction,
    className: 'h-full',
  },
  argTypes: {
    actions: { control: false },
    banner: { control: false },
    children: { control: false },
  },
  decorators: [screenFrame],
} satisfies Meta<typeof OnboardingTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const FirstStep: Story = {
  tags: ['!dev'],
  args: {
    title: 'Tell us about you',
    subtitle: 'Your birth date confirms you are an adult.',
    progress: { step: 1, total: 12, label: 'Step 1 of 12', name: 'Onboarding progress' },
    back: undefined,
    children: (
      <Text variant="body" tone="muted">
        The name and birth date fields go here.
      </Text>
    ),
  },
};

export const WithSkip: Story = {
  tags: ['!dev'],
  args: {
    title: 'Connect your calendar',
    subtitle: 'Optional: it measures the real time you give to what you plan.',
    progress: { step: 12, total: 12, label: 'Step 12 of 12', name: 'Onboarding progress' },
    children: (
      <Text variant="body" tone="muted">
        What connecting the calendar does goes here.
      </Text>
    ),
    actions: (
      <>
        <Button icon={CalendarDays} fullWidth>
          Connect Google Calendar
        </Button>
        <Button variant="ghost" fullWidth>
          Skip for now
        </Button>
      </>
    ),
  },
};

// A step split in screens: the bar advances one fifth of step 11 with each part.
export const SubStep: Story = {
  tags: ['!dev'],
  args: {
    title: 'Name it and pick its unit',
    subtitle: 'The name you will see every day, and what you count.',
    progress: {
      step: 11,
      total: 12,
      label: 'Step 11 of 12',
      name: 'Onboarding progress',
      subStep: { current: 2, total: 5, label: 'Part 2 of 5' },
    },
    children: (
      <Text variant="body" tone="muted">
        The name and unit fields go here.
      </Text>
    ),
  },
};

export const WithBanner: Story = {
  tags: ['!dev'],
  args: {
    banner: (
      <Banner
        tone="error"
        title="We could not save your answer"
        dismissLabel="Dismiss"
        action={
          <Button variant="secondary" size="sm" icon={RefreshCw}>
            Try again
          </Button>
        }
      >
        Check your connection and try again.
      </Banner>
    ),
  },
};

// A 1280 px wide screen, scaled to the width of the docs column.
export const Tablet: Story = { tags: ['!dev'], parameters: { wide: true } };

export const Desktop: Story = {
  tags: ['!dev'],
  parameters: { desktop: true },
};
