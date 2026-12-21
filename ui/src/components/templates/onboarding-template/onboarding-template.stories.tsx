import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { CalendarDays, ChevronRight, RefreshCw } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { Banner } from '@/components/molecules/banner';
import { RadioCardGroup } from '@/components/molecules/radio-card-group';
import { OnboardingTemplate } from '@/components/templates/onboarding-template';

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
    className: 'min-h-0',
  },
  argTypes: {
    actions: { control: false },
    banner: { control: false },
    children: { control: false },
  },
  decorators: [phone],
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

// Shown at a third of its size, real controls would fall below the 24 px target size, so the
// wide preview stands the content in with text: it only shows where the brand panel goes.
export const Wide: Story = {
  tags: ['!dev'],
  decorators: [wide],
  args: {
    back: undefined,
    children: (
      <Text variant="body" tone="muted">
        The controls of the question go here.
      </Text>
    ),
    actions: (
      <Text variant="body" tone="muted">
        The footer action goes here.
      </Text>
    ),
  },
};
