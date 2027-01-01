import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from '@/components/atoms/card';
import { Text } from '@/components/atoms/text';

const content = (
  <>
    <Text as="h3" variant="title">
      Your starting point
    </Text>
    <Text tone="muted">Start with one small habit of 5 minutes a day.</Text>
  </>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Card',
  component: Card,
  tags: ['beta'],
  args: { children: content, className: 'max-w-80' },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof Card>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Sunken: Story = { tags: ['!dev'], args: { tone: 'sunken' } };
export const Highlight: Story = { tags: ['!dev'], args: { tone: 'highlight' } };
export const Selected: Story = { tags: ['!dev'], args: { tone: 'selected' } };
export const Raised: Story = { tags: ['!dev'], args: { elevation: 'raised' } };
export const PaddingSmall: Story = { tags: ['!dev'], args: { padding: 'sm' } };
export const PaddingLarge: Story = { tags: ['!dev'], args: { padding: 'lg' } };
