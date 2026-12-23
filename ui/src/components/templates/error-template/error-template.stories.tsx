import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import {
  CalendarCheck,
  Clock,
  CloudOff,
  Compass,
  Flag,
  Hourglass,
  LogIn,
  RefreshCw,
  Sparkles,
  TriangleAlert,
  WifiOff,
} from 'lucide-react';
import { Button } from '@/components/atoms/button/button';
import { ErrorTemplate } from '@/components/templates/error-template';
import { DesktopFrame } from '@/foundations/desktop-frame';
import { cn } from '@/lib/cn';

/**
 * The window the page fills, drawn as a visible frame: a phone up to 360 by 640 by default, up to 800 px
 * wide with `parameters.wide`, and the shared 1280 px screen with `parameters.desktop`.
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

const tryAgain = (
  <Button icon={RefreshCw} fullWidth>
    Try again
  </Button>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Templates/ErrorTemplate',
  component: ErrorTemplate,
  tags: ['beta'],
  args: {
    productName: 'Mi Kairo',
    icon: Compass,
    title: 'Page not found',
    body: 'The link may be old, or the page moved. Your habits and logs are safe.',
    actions: (
      <Button icon={CalendarCheck} fullWidth>
        Go to Today
      </Button>
    ),
    className: 'h-full',
  },
  argTypes: { actions: { control: false }, icon: { control: false } },
  decorators: [screenFrame],
} satisfies Meta<typeof ErrorTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const GeneralError: Story = {
  name: 'General error',
  tags: ['!dev'],
  args: {
    tone: 'streak',
    icon: TriangleAlert,
    title: 'Something went wrong',
    body: 'We could not load this screen. Try again; if it happens again, tell us.',
    actions: (
      <>
        {tryAgain}
        <Button variant="secondary" icon={Flag} fullWidth>
          Report the problem
        </Button>
      </>
    ),
    reference: { label: 'Support reference', value: '3f2b8c1e-7d4a-4e9b-a6c2-91d05e7f3a18' },
  },
};

export const SessionExpired: Story = {
  name: 'Session expired',
  tags: ['!dev'],
  args: {
    icon: Clock,
    title: 'Your session ended',
    body: 'For your security we signed you out after a while away. Sign in to pick up where you left off.',
    actions: (
      <Button icon={LogIn} fullWidth>
        Sign in
      </Button>
    ),
  },
};

export const Offline: Story = {
  tags: ['!dev'],
  args: {
    icon: WifiOff,
    title: 'You are offline',
    body: 'Check your connection. What you logged on this device is kept and syncs when you are back.',
    actions: tryAgain,
  },
};

export const ServiceUnavailable: Story = {
  name: 'Service unavailable',
  tags: ['!dev'],
  args: {
    tone: 'streak',
    icon: CloudOff,
    title: 'We are not available right now',
    body: 'We are working on it. Try again in a few minutes; your data is safe.',
    actions: tryAgain,
    reference: { label: 'Support reference', value: '9c41d7a2-0b3e-4f58-8d26-5e7a1c9b4f03' },
  },
};

export const TooManyAttempts: Story = {
  name: 'Too many attempts',
  tags: ['!dev'],
  args: {
    icon: Hourglass,
    title: 'Too many attempts',
    body: 'To keep your account safe, wait a few minutes before you try again.',
    actions: (
      <Button icon={LogIn} fullWidth>
        Back to sign in
      </Button>
    ),
  },
};

export const NewVersion: Story = {
  name: 'New version available',
  tags: ['!dev'],
  args: {
    icon: Sparkles,
    title: 'A new version is ready',
    body: 'Reload to get the latest changes. Nothing you logged is lost.',
    actions: (
      <Button icon={RefreshCw} fullWidth>
        Reload
      </Button>
    ),
  },
};

export const Tablet: Story = { tags: ['!dev'], parameters: { wide: true } };

// A 1280 px wide screen, scaled to the width of the docs column.
export const Desktop: Story = { tags: ['!dev'], parameters: { desktop: true } };

export const DesktopGeneralError: Story = {
  name: 'Desktop general error',
  tags: ['!dev'],
  parameters: { desktop: true },
  args: GeneralError.args,
};
