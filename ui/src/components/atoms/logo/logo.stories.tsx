import type { Meta, StoryObj } from '@storybook/react-vite';
import { Logo } from '@/components/atoms/logo';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Logo',
  component: Logo,
  tags: ['beta'],
  args: { label: 'Mi Kairo', name: 'Mi Kairo' },
} satisfies Meta<typeof Logo>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Full: Story = { tags: ['!dev'], args: { variant: 'full' } };

export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };

export const Mono: Story = {
  tags: ['!dev'],
  args: { tone: 'mono', variant: 'full' },
  decorators: [
    (Story) => (
      <span className="inline-flex text-fg-muted">
        <Story />
      </span>
    ),
  ],
};
export const OnAction: Story = {
  tags: ['!dev'],
  args: { tone: 'onAction', variant: 'full' },
  decorators: [
    (Story) => (
      <span className="inline-flex rounded-card bg-action p-3">
        <Story />
      </span>
    ),
  ],
};
export const Decorative: Story = { tags: ['!dev'], args: { label: undefined } };
