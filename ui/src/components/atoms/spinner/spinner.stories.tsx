import type { Meta, StoryObj } from '@storybook/react-vite';
import { Spinner } from '@/components/atoms/spinner';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Spinner',
  component: Spinner,
  tags: ['beta'],
} satisfies Meta<typeof Spinner>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Standalone: Story = { tags: ['!dev'], args: { label: 'Loading your week' } };
