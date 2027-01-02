import type { Meta, StoryObj } from '@storybook/react-vite';
import { Briefcase } from 'lucide-react';
import { Card } from '@/components/atoms/card';
import { Text } from '@/components/atoms/text';

const picture = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360"><rect width="640" height="360" fill="#7cb8c9"/><rect y="220" width="640" height="140" fill="#e7cf9f"/><circle cx="500" cy="90" r="44" fill="#f6e7b4"/></svg>',
)}`;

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
export const WithImage: Story = {
  tags: ['!dev'],
  args: { className: 'max-w-2xl', image: { color: 'orange', icon: Briefcase, src: picture } },
};
export const WithoutImage: Story = {
  tags: ['!dev'],
  args: { className: 'max-w-2xl', image: { color: 'orange', icon: Briefcase } },
};
export const PaddingSmall: Story = { tags: ['!dev'], args: { padding: 'sm' } };
export const PaddingLarge: Story = { tags: ['!dev'], args: { padding: 'lg' } };
