import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarSync, Plus } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Card } from '@/components/atoms/card';
import { illustrationNames } from '@/components/atoms/illustration';
import { EmptyState } from '@/components/molecules/empty-state';

/** A column up to 480 px, like the Today screen; it fills a narrower preview. */
const decorators: Meta['decorators'] = [
  (Story) => (
    <div className="w-full max-w-120">
      <Story />
    </div>
  ),
];

/** A card in that column, like a section of the dashboard. */
const inCard: Meta['decorators'] = [
  (Story) => (
    <Card padding="sm">
      <Story />
    </Card>
  ),
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/EmptyState',
  component: EmptyState,
  tags: ['beta'],
  args: {
    illustration: 'empty-today',
    title: 'Nothing planned for today',
    children: 'Create your first habit and it shows here every day you plan it.',
    action: <Button icon={Plus}>Create a habit</Button>,
  },
  argTypes: {
    action: { control: false },
    secondaryAction: { control: false },
    illustration: { control: 'select', options: illustrationNames },
  },
  decorators,
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithSecondary: Story = {
  tags: ['!dev'],
  args: {
    illustration: 'sessions-locked-calendar',
    title: 'Sessions need your calendar',
    children: 'Connect Google Calendar to time your planned blocks with focus sessions.',
    action: <Button icon={CalendarSync}>Connect Google Calendar</Button>,
    secondaryAction: <Button variant="ghost">Not now</Button>,
  },
};

export const InCard: Story = {
  tags: ['!dev'],
  args: {
    size: 'card',
    headingLevel: 3,
    illustration: 'empty-dashboard',
    title: 'No data for this week yet',
    children: 'Log a habit and this chart fills in.',
    action: <Button icon={Plus}>Log a habit</Button>,
  },
  decorators: inCard,
};

export const InCardWithSecondary: Story = {
  ...InCard,
  tags: ['!dev'],
  args: {
    ...InCard.args,
    secondaryAction: <Button variant="ghost">See last week</Button>,
  },
};

export const ActionHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button'] } },
};

export const ActionFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
