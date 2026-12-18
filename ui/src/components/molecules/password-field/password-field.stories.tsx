import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, within } from 'storybook/test';
import { PasswordField } from '@/components/molecules/password-field';

// A typed decorator: an inline one would make Storybook infer the union props as never.
const narrow: Decorator = (Story) => (
  <div className="w-full max-w-72">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/PasswordField',
  component: PasswordField,
  tags: ['beta'],
  args: {
    label: 'Password',
    revealLabel: 'Show password',
    autoComplete: 'current-password',
    defaultValue: 'river-lamp-42',
  },
  decorators: [narrow],
} satisfies Meta<typeof PasswordField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Visible: Story = {
  tags: ['!dev'],
  // The Docs page plays it too, so the card shows the password as text.
  parameters: { docs: { story: { autoplay: true } } },
  play: async ({ args, canvasElement }) => {
    const toggle = within(canvasElement).getByRole('button', { name: args.revealLabel });
    await userEvent.click(toggle);
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  },
};
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
export const NewPassword: Story = {
  tags: ['!dev'],
  args: {
    label: 'New password',
    helper: 'At least 8 characters',
    autoComplete: 'new-password',
    defaultValue: undefined,
  },
};
export const Invalid: Story = {
  tags: ['!dev'],
  args: { error: 'That email and password do not match' },
};
