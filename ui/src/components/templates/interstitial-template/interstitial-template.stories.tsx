import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Check, Eye, FileClock, RefreshCw, RotateCcw, Share2 } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Link } from '@/components/atoms/link';
import { Text } from '@/components/atoms/text';
import { Banner } from '@/components/molecules/banner';
import { FeatureList } from '@/components/molecules/feature-list';
import { InterstitialTemplate } from '@/components/templates/interstitial-template';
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
    className: 'h-full',
  },
  argTypes: {
    actions: { control: false },
    banner: { control: false },
    children: { control: false },
    footer: { control: false },
  },
  decorators: [screenFrame],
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

export const DesktopRestore: Story = { ...Restore, tags: ['!dev'], parameters: { desktop: true } };
