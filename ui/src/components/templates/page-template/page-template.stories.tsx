import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Plus } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { PageTemplate } from '@/components/templates/page-template';

/** A content column, as inside the AppShell. */
const column: Decorator = (Story) => (
  <div className="w-full max-w-180">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Templates/PageTemplate',
  component: PageTemplate,
  tags: ['beta'],
  args: {
    title: 'Settings',
    children: (
      <Text as="p" variant="body" tone="muted">
        The content of the page.
      </Text>
    ),
  },
  argTypes: { children: { control: false }, actions: { control: false } },
  decorators: [column],
} satisfies Meta<typeof PageTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithDescription: Story = {
  tags: ['!dev'],
  args: { title: 'Archive', description: 'Habits you paused or finished, with their history.' },
};

export const WithActions: Story = {
  tags: ['!dev'],
  args: {
    title: 'Goals',
    actions: (
      <Button size="sm" icon={Plus}>
        New goal
      </Button>
    ),
  },
};

export const HiddenTitle: Story = { tags: ['!dev'], args: { title: 'Today', hideTitle: true } };
