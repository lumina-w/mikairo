import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarSync, CalendarX2, RefreshCw, Unlink } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Link } from '@/components/atoms/link';
import { Banner } from '@/components/molecules/banner';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/Banner',
  component: Banner,
  tags: ['beta'],
  args: {
    title: 'Your calendar is connected',
    children: 'Planned blocks show on Today within a few minutes.',
    action: (
      <Link href="#today" variant="standalone">
        Go to Today
      </Link>
    ),
    dismissLabel: 'Dismiss',
    onDismiss: () => undefined,
  },
  argTypes: { action: { control: false } },
} satisfies Meta<typeof Banner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SuccessTone: Story = {
  tags: ['!dev'],
  args: {
    tone: 'success',
    title: 'Habit saved',
    children: 'It shows on Today from tomorrow.',
    action: (
      <Link href="#today" variant="standalone">
        Go to Today
      </Link>
    ),
  },
};
export const WarningTone: Story = {
  tags: ['!dev'],
  args: {
    tone: 'warning',
    title: 'Calendar access expires soon',
    children: 'Reconnect it this week to keep your planned blocks.',
    action: (
      <Button variant="secondary" size="sm" icon={CalendarSync}>
        Reconnect
      </Button>
    ),
  },
};
export const ErrorTone: Story = {
  tags: ['!dev'],
  args: {
    tone: 'error',
    title: 'We could not sync your calendar',
    children: 'Your habits are safe. Try again in a few minutes.',
    action: (
      <Button variant="secondary" size="sm" icon={RefreshCw}>
        Try again
      </Button>
    ),
  },
};
export const Appearing: Story = {
  tags: ['!dev'],
  args: {
    title: 'Your weekly report is ready',
    children: 'It compares planned and done hours.',
    action: (
      <Link href="#reports" variant="standalone">
        See report
      </Link>
    ),
  },
};

export const WithButton: Story = { ...ErrorTone, tags: ['!dev'] };
export const Wrapping: Story = {
  tags: ['!dev'],
  args: {
    tone: 'warning',
    title: 'Calendar access expires soon',
    children:
      'Google asks you to approve access again every few months. Reconnect it this week to keep your planned blocks on Today.',
    action: (
      <Button variant="secondary" size="sm" icon={CalendarSync}>
        Reconnect
      </Button>
    ),
  },
};
export const Dismissing: Story = { ...SuccessTone, tags: ['!dev'] };
export const CloseHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button[aria-label="Dismiss"]'] } },
};
export const CloseFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button[aria-label="Dismiss"]'] } },
};

export const Persistent: Story = {
  tags: ['!dev'],
  args: {
    dismissLabel: undefined,
    onDismiss: undefined,
    title: 'You are offline',
    children: 'What you log now is saved on this device and sent when you connect.',
    action: null,
  },
};

export const CustomIcon: Story = {
  tags: ['!dev'],
  args: {
    tone: 'warning',
    icon: CalendarX2,
    title: 'The block of Reading is gone',
    children: 'Its series no longer exists in your calendar.',
    action: (
      <Link href="#habit" variant="standalone">
        Open the habit
      </Link>
    ),
  },
};

const brokenLink = {
  tone: 'warning' as const,
  icon: CalendarX2,
  dismissLabel: undefined,
  onDismiss: undefined,
  title: 'The block of Reading no longer exists in your calendar',
  children: 'Meanwhile the habit cannot be used in Sessions. Choose what to do:',
};

export const SeveralActions: Story = {
  tags: ['!dev'],
  args: {
    ...brokenLink,
    action: (
      <>
        <Button size="sm" icon={CalendarSync}>
          Link to another series
        </Button>
        <Button variant="secondary" size="sm" icon={Unlink}>
          Make it free
        </Button>
        <Button variant="ghost" size="sm">
          Archive
        </Button>
      </>
    ),
  },
};

export const SeveralActionsBusy: Story = {
  tags: ['!dev'],
  args: {
    ...brokenLink,
    action: (
      <>
        <Button
          size="sm"
          icon={CalendarSync}
          disabled
          disabledReason="Wait until the habit is free"
        >
          Link to another series
        </Button>
        <Button variant="secondary" size="sm" icon={Unlink} loading loadingReason="Making it free">
          Make it free
        </Button>
        <Button variant="ghost" size="sm" disabled disabledReason="Wait until the habit is free">
          Archive
        </Button>
      </>
    ),
  },
};
