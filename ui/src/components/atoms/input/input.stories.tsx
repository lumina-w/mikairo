import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useRef } from 'react';
import { Input, type InputProps } from '@/components/atoms/input';
import { Text } from '@/components/atoms/text';

/** Presses the password toggle once on mount, so the preview shows the value revealed. */
function ShownPassword(props: InputProps) {
  const wrapper = useRef<HTMLDivElement>(null);
  const pressed = useRef(false);
  useEffect(() => {
    if (pressed.current) return;
    pressed.current = true;
    wrapper.current?.querySelector<HTMLButtonElement>('button[aria-pressed]')?.click();
  }, []);
  return (
    <div ref={wrapper} className="contents">
      <Input {...props} />
    </div>
  );
}

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Input',
  component: Input,
  tags: ['beta'],
  args: { 'aria-label': 'Name', placeholder: 'Ana Ruiz', autoComplete: 'name' },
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
    placeholder: 'Your password',
    type: 'password',
    defaultValue: 'correct horse',
    revealLabel: 'Show password',
  },
};
export const Email: Story = {
  tags: ['!dev'],
  args: {
    'aria-label': 'Email',
    placeholder: 'name@example.com',
    type: 'email',
    autoComplete: 'email',
  },
};
export const PasswordShown: Story = {
  tags: ['!dev'],
  args: { ...Password.args },
  render: (args) => <ShownPassword {...args} />,
};
export const NumberType: Story = {
  name: 'Number',
  tags: ['!dev'],
  args: { 'aria-label': 'Minimum', placeholder: '10', type: 'number', min: 1, max: 999 },
};
export const DateType: Story = {
  name: 'Date',
  tags: ['!dev'],
  args: { 'aria-label': 'Start date', placeholder: 'dd/mm/yyyy', type: 'date' },
};
export const Time: Story = {
  tags: ['!dev'],
  args: { 'aria-label': 'Reminder time', placeholder: '08:00', type: 'time' },
};
export const WithTrailing: Story = {
  tags: ['!dev'],
  args: {
    'aria-label': 'Focus length',
    placeholder: '25',
    type: 'number',
    min: 1,
    max: 180,
    trailing: (
      <Text as="span" tone="muted" className="pe-3">
        min
      </Text>
    ),
  },
};
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };

export const Filled: Story = { tags: ['!dev'], args: { defaultValue: 'Ana Ruiz' } };
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['div:has(> input)'] } },
};
export const Focus: Story = { tags: ['!dev'], parameters: { pseudo: { focusVisible: ['input'] } } };
export const Invalid: Story = {
  tags: ['!dev'],
  args: { ...Email.args, invalid: true, defaultValue: 'ana@' },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    ...Email.args,
    disabled: true,
    disabledReason: 'Your email cannot change here',
    defaultValue: 'ana@example.com',
  },
};
export const ReadOnly: Story = {
  tags: ['!dev'],
  args: {
    ...Email.args,
    readOnly: true,
    readOnlyReason: 'Your email comes from your Google account',
    defaultValue: 'ana@example.com',
  },
};
