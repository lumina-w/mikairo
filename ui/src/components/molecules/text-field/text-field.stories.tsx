import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { TextField } from '@/components/molecules/text-field';

// A typed decorator: an inline one would make Storybook infer the union props as never.
const narrow: Decorator = (Story) => (
  <div className="w-full max-w-72">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/TextField',
  component: TextField,
  tags: ['beta'],
  args: { label: 'Name', helper: 'Shown on your profile', autoComplete: 'name' },
  decorators: [narrow],
} satisfies Meta<typeof TextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Email: Story = {
  tags: ['!dev'],
  args: {
    type: 'email',
    label: 'Email',
    helper: 'Use the email you sign in with',
    autoComplete: 'email',
  },
};
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
export const WithCounter: Story = {
  tags: ['!dev'],
  args: {
    label: 'Habit name',
    helper: undefined,
    counter: '15/40',
    defaultValue: 'Morning reading',
    maxLength: 40,
  },
};
export const Invalid: Story = {
  tags: ['!dev'],
  args: {
    type: 'email',
    label: 'Email',
    defaultValue: 'ana@',
    error: 'Enter an email like name@example.com',
  },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    type: 'email',
    label: 'Email',
    helper: undefined,
    defaultValue: 'ana@example.com',
    disabled: true,
    disabledReason: 'Your email comes from your Google account',
  },
};
