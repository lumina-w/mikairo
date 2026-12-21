import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Check, Eye, FileClock, RefreshCw, RotateCcw, Share2 } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Link } from '@/components/atoms/link';
import { Text } from '@/components/atoms/text';
import { Banner } from '@/components/molecules/banner';
import { FeatureList } from '@/components/molecules/feature-list';
import { InterstitialTemplate } from '@/components/templates/interstitial-template';

const changes = (
  <FeatureList
    density="compact"
    items={[
      {
        icon: FileClock,
        title: 'How long we keep your data',
        description: 'Exports are deleted 72 hours after they are ready.',
      },
      {
        icon: Share2,
        title: 'Who we share it with',
        description: 'We name the email provider that sends your reminders.',
      },
      {
        icon: Eye,
        title: 'Your consent history',
        description: 'Every consent you give or withdraw is kept as proof.',
      },
    ]}
  />
);

const renewalActions = (
  <>
    <Button icon={Check} fullWidth>
      Accept
    </Button>
    <Button variant="dangerGhost" fullWidth>
      Delete account
    </Button>
  </>
);

const renewalFooter = (
  <Text variant="bodySm" tone="muted">
    Read the <Link href="#privacy">privacy policy</Link> and the <Link href="#terms">terms</Link>.
  </Text>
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
  title: 'Templates/InterstitialTemplate',
  component: InterstitialTemplate,
  tags: ['beta'],
  args: {
    productName: 'Mi Kairo',
    tagline: 'Small habits, every day, on your own calendar.',
    title: 'Our privacy policy changed',
    subtitle: 'Read what changed and accept it to keep using the app.',
    children: changes,
    actions: renewalActions,
    footer: renewalFooter,
    className: 'min-h-0',
  },
  argTypes: {
    actions: { control: false },
    banner: { control: false },
    children: { control: false },
    footer: { control: false },
  },
  decorators: [phone],
} satisfies Meta<typeof InterstitialTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Restore: Story = {
  tags: ['!dev'],
  args: {
    title: 'Your account is being deleted',
    subtitle: 'It will be deleted for good on 28 December. You can still keep it.',
    children: (
      <Text variant="body">
        Cancelling restores your habits, goals and coins. Connect your calendar again afterwards.
      </Text>
    ),
    actions: (
      <>
        <Button icon={RotateCcw} fullWidth>
          Cancel the deletion
        </Button>
        <Button variant="ghost" fullWidth>
          Exit
        </Button>
      </>
    ),
    footer: undefined,
  },
};

// Shown at a third of its size, real controls would fall below the 24 px target size, so the
// wide preview stands the content in with text: it only shows where the brand panel goes.
export const Wide: Story = {
  tags: ['!dev'],
  decorators: [wide],
  args: {
    children: (
      <Text variant="body" tone="muted">
        The summary of the screen goes here.
      </Text>
    ),
    actions: (
      <Text variant="body" tone="muted">
        The answers go here.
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
