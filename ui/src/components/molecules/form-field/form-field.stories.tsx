import type { Meta, StoryObj } from '@storybook/react-vite';
import { Input } from '@/components/atoms/input';
import { FormField } from '@/components/molecules/form-field';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/FormField',
  component: FormField,
  tags: ['beta'],
  args: {
    label: 'Email',
    helper: 'Use the email you sign in with',
    children: (control) => <Input type="email" autoComplete="email" {...control} />,
  },
  argTypes: { children: { control: false } },
  decorators: [
    (Story) => (
      <div className="w-full max-w-72">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof FormField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Invalid: Story = {
  tags: ['!dev'],
  args: { error: 'Enter an email like name@example.com' },
};
export const WithCounter: Story = {
  tags: ['!dev'],
  args: {
    label: 'Name',
    helper: undefined,
    counter: '15/40',
    children: (control) => <Input defaultValue="Morning reading" maxLength={40} {...control} />,
  },
};
export const Optional: Story = {
  tags: ['!dev'],
  args: {
    label: 'Nickname',
    helper: undefined,
    optionalText: '(optional)',
    children: (control) => <Input {...control} />,
  },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    disabled: true,
    children: (control) => (
      <Input
        type="email"
        defaultValue="ana@example.com"
        disabled
        disabledReason="Your email comes from your Google account"
        {...control}
      />
    ),
  },
};
