import type { Meta, StoryObj } from '@storybook/react-vite';
import { Skeleton } from '@/components/atoms/skeleton';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Skeleton',
  component: Skeleton,
  tags: ['beta'],
  args: { width: '12rem' },
} satisfies Meta<typeof Skeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Circle: Story = { tags: ['!dev'], args: { shape: 'circle', width: undefined } };
export const Block: Story = { tags: ['!dev'], args: { shape: 'block' } };
