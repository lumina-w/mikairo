import type { Meta, StoryObj } from '@storybook/react-vite';
import { Input } from '@/components/atoms/input';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Input',
  component: Input,
  tags: ['beta'],
  args: {
    'aria-label': 'Email',
    placeholder: 'name@example.com',
    type: 'email',
    autoComplete: 'email',
  },
  argTypes: { trailing: { control: false } },
} satisfies Meta<typeof Input>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Password: Story = {
  tags: ['!dev'],
  args: {
    'aria-label': 'Password',
    autoComplete: 'current-password',
    placeholder: undefined,
    type: 'password',
    defaultValue: 'correct horse',
    revealLabel: 'Show password',
  },
};
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };

export const Filled: Story = { tags: ['!dev'], args: { defaultValue: 'ana@example.com' } };
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['div:has(> input)'] } },
};
export const Focus: Story = { tags: ['!dev'], parameters: { pseudo: { focusVisible: ['input'] } } };
export const Invalid: Story = { tags: ['!dev'], args: { invalid: true, defaultValue: 'ana@' } };
export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    disabled: true,
    disabledReason: 'Your email cannot change here',
    defaultValue: 'ana@example.com',
  },
};
export const ReadOnly: Story = {
  tags: ['!dev'],
  args: {
    readOnly: true,
    readOnlyReason: 'Your email comes from your Google account',
    defaultValue: 'ana@example.com',
  },
};
