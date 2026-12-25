import type { Meta, StoryObj } from '@storybook/react-vite';
import { Mail } from 'lucide-react';
import { Icon } from '@/components/atoms/icon';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Icon',
  component: Icon,
  tags: ['beta'],
  args: { icon: Mail },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof Icon>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ExtraSmall: Story = { tags: ['!dev'], args: { size: 'xs' } };
export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
export const ExtraLarge: Story = { tags: ['!dev'], args: { size: 'xl' } };

export const Default: Story = { tags: ['!dev'], args: { tone: 'default' } };
export const Muted: Story = { tags: ['!dev'], args: { tone: 'muted' } };
export const Subtle: Story = { tags: ['!dev'], args: { tone: 'subtle' } };
export const Danger: Story = { tags: ['!dev'], args: { tone: 'danger' } };
export const Success: Story = { tags: ['!dev'], args: { tone: 'success' } };
export const Warning: Story = { tags: ['!dev'], args: { tone: 'warning' } };
export const Info: Story = { tags: ['!dev'], args: { tone: 'info' } };

export const Labelled: Story = { tags: ['!dev'], args: { label: 'Email', tone: 'muted' } };
