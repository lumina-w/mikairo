import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarSync, RefreshCw } from 'lucide-react';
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

export const Anatomy: Story = {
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
