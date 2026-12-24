import type { Meta, StoryObj } from '@storybook/react-vite';
import { FieldMessage } from '@/components/molecules/field-message';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/FieldMessage',
  component: FieldMessage,
  tags: ['beta'],
  args: { children: 'Use the email you sign in with' },
  // As wide as its text up to a field's width, so a short message does not wrap in a narrow preview.
  decorators: [
    (Story) => (
      <div className="w-max max-w-80">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FieldMessage>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ErrorTone: Story = {
  tags: ['!dev'],
  args: { tone: 'error', children: 'Enter an email like name@example.com' },
};
export const SuccessTone: Story = {
  tags: ['!dev'],
  args: { tone: 'success', children: 'This email is free to use' },
};
export const Wrapping: Story = {
  tags: ['!dev'],
  args: {
    tone: 'error',
    children: 'This email already has an account. Sign in instead, or recover your password.',
  },
  decorators: [
    (Story) => (
      <div className="max-w-60">
        <Story />
      </div>
    ),
  ],
};
