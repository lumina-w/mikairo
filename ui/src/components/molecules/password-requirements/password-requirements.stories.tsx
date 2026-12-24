import type { Meta, StoryObj } from '@storybook/react-vite';
import { PasswordRequirements } from '@/components/molecules/password-requirements';

const statusLabels = { failed: 'Not met', met: 'Met', pending: 'Not met yet' };

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/PasswordRequirements',
  component: PasswordRequirements,
  tags: ['beta'],
  args: {
    statusLabels,
    requirements: [
      { id: 'length', label: 'At least 8 characters', status: 'met' },
      { id: 'number', label: 'One number', status: 'pending' },
      { id: 'email', label: 'Different from your email', status: 'met' },
    ],
  },
} satisfies Meta<typeof PasswordRequirements>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const AllPending: Story = {
  tags: ['!dev'],
  args: {
    requirements: [
      { id: 'length', label: 'At least 8 characters', status: 'pending' },
      { id: 'number', label: 'One number', status: 'pending' },
      { id: 'email', label: 'Different from your email', status: 'pending' },
    ],
  },
};
export const AllMet: Story = {
  tags: ['!dev'],
  args: {
    requirements: [
      { id: 'length', label: 'At least 8 characters', status: 'met' },
      { id: 'number', label: 'One number', status: 'met' },
      { id: 'email', label: 'Different from your email', status: 'met' },
    ],
  },
};
export const AfterSubmit: Story = {
  tags: ['!dev'],
  args: {
    requirements: [
      { id: 'length', label: 'At least 8 characters', status: 'met' },
      { id: 'number', label: 'One number', status: 'failed' },
      { id: 'email', label: 'Different from your email', status: 'met' },
    ],
  },
};
