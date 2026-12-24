import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarDays, Clock, Globe, KeyRound, Lock, RefreshCw, User } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Banner } from '@/components/molecules/banner';
import { ListRow } from '@/components/molecules/list-row';
import { ListSection } from '@/components/molecules/list-section';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/ListSection',
  component: ListSection,
  tags: ['beta'],
  args: {
    title: 'Profile',
    children: (
      <>
        <ListRow
          as="li"
          divider
          icon={User}
          title="Name"
          value="Valentina"
          control="chevron"
          onClick={() => {}}
        />
        <ListRow as="li" divider icon={Lock} title="Email" value="valentina@example.com" />
        <ListRow
          as="li"
          divider
          icon={KeyRound}
          title="Password"
          control="chevron"
          onClick={() => {}}
        />
      </>
    ),
  },
  argTypes: { children: { control: false }, banner: { control: false } },
  decorators: [
    (Story) => (
      <div className="w-full max-w-100">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ListSection>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithFooter: Story = {
  tags: ['!dev'],
  args: {
    title: 'Preferences',
    footer: 'Your days, reminders and reports follow your time zone.',
    children: (
      <>
        <ListRow
          as="li"
          divider
          icon={Globe}
          title="Language"
          value="Español"
          control="chevron"
          onClick={() => {}}
        />
        <ListRow
          as="li"
          divider
          icon={Clock}
          title="Time zone"
          value="Bogotá (GMT-5)"
          control="chevron"
          onClick={() => {}}
        />
        <ListRow
          as="li"
          divider
          icon={CalendarDays}
          title="Week start day"
          value="Monday"
          control="chevron"
          onClick={() => {}}
        />
      </>
    ),
  },
};

export const WithBanner: Story = {
  tags: ['!dev'],
  args: {
    banner: (
      <Banner
        tone="info"
        title="You are offline"
        dismissLabel="Dismiss"
        action={
          <Button variant="secondary" size="sm" icon={RefreshCw}>
            Try again
          </Button>
        }
      >
        These details change once you are back online.
      </Banner>
    ),
  },
};

export const SingleRow: Story = {
  tags: ['!dev'],
  args: {
    title: 'Calendar',
    children: (
      <ListRow
        as="li"
        divider
        icon={CalendarDays}
        title="Google Calendar"
        value="Connected"
        control="chevron"
        onClick={() => {}}
      />
    ),
  },
};
