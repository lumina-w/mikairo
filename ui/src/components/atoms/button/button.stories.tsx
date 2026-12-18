import type { Meta, StoryObj } from '@storybook/react-vite';
import { ArrowRight, Mail } from 'lucide-react';
import { Button } from '@/components/atoms/button';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Button',
  component: Button,
  tags: ['beta'],
  args: { children: 'Save changes' },
  argTypes: {
    leadingIcon: { control: false },
    trailingIcon: { control: false },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Secondary: Story = { tags: ['!dev'], args: { variant: 'secondary' } };
export const Ghost: Story = { tags: ['!dev'], args: { variant: 'ghost' } };
export const Danger: Story = {
  tags: ['!dev'],
  args: { variant: 'danger', children: 'Delete account' },
};
export const DangerGhost: Story = {
  tags: ['!dev'],
  args: { variant: 'dangerGhost', children: 'Delete account' },
};

export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };

export const LeadingIcon: Story = {
  tags: ['!dev'],
  args: { leadingIcon: Mail, children: 'Send link' },
};
export const TrailingIcon: Story = {
  tags: ['!dev'],
  args: { trailingIcon: ArrowRight, children: 'Continue' },
};
export const FullWidth: Story = { tags: ['!dev'], args: { fullWidth: true } };

export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: true } } };
export const Focus: Story = { tags: ['!dev'], parameters: { pseudo: { focusVisible: true } } };
export const Active: Story = { tags: ['!dev'], parameters: { pseudo: { active: true } } };
export const Disabled: Story = { tags: ['!dev'], args: { disabled: true } };
export const Loading: Story = { tags: ['!dev'], args: { loading: true } };
