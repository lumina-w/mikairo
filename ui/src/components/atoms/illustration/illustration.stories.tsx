import type { Meta, StoryObj } from '@storybook/react-vite';
import { Illustration, illustrationNames } from '@/components/atoms/illustration';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Illustration',
  component: Illustration,
  tags: ['beta'],
  args: { name: 'verify-email' },
  argTypes: { name: { control: 'select', options: illustrationNames } },
} satisfies Meta<typeof Illustration>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
export const Labelled: Story = { tags: ['!dev'], args: { label: 'An envelope with a check mark' } };
