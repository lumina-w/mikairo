import type { Meta, StoryObj } from '@storybook/react-vite';
import { Link } from '@/components/atoms/link';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Link',
  component: Link,
  tags: ['beta'],
  args: { children: 'Forgot your password?', href: '#' },
  argTypes: { as: { control: false } },
} satisfies Meta<typeof Link>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Standalone: Story = {
  tags: ['!dev'],
  args: { variant: 'standalone', children: 'Create an account' },
};
export const StandaloneArrow: Story = {
  tags: ['!dev'],
  args: { variant: 'standalone', arrow: true, children: 'See all habits' },
};
export const Muted: Story = { tags: ['!dev'], args: { tone: 'muted', children: 'Terms of use' } };
export const External: Story = {
  tags: ['!dev'],
  args: {
    children: 'Privacy policy',
    href: 'https://example.com',
    externalLabel: '(opens in a new tab)',
  },
};

export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['a'] } } };
export const Focus: Story = { tags: ['!dev'], parameters: { pseudo: { focusVisible: ['a'] } } };
