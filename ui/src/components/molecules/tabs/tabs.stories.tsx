import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@/components/atoms/text';
import { Tabs } from '@/components/molecules/tabs';

const panel = (text: string) => (
  <Text as="p" variant="body" tone="muted">
    {text}
  </Text>
);

const items = [
  { value: 'account', label: 'Account', panel: panel('Your name and your email.') },
  { value: 'password', label: 'Password', panel: panel('A password and its repetition.') },
  { value: 'permissions', label: 'Permissions', panel: panel('The two consents.') },
];

/** A phone-wide column, like the sign-up form, or a 480 px one with `parameters.wide`. */
const decorators: Meta['decorators'] = [
  (Story, { parameters }) => (
    <div
      className={(parameters as { wide?: boolean }).wide ? 'w-full max-w-120' : 'w-full max-w-80'}
    >
      <Story />
    </div>
  ),
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/Tabs',
  component: Tabs,
  tags: ['beta'],
  args: {
    'aria-label': 'Sign-up steps',
    invalidLabel: 'has errors',
    items,
  },
  argTypes: { items: { control: false } },
  decorators,
} satisfies Meta<typeof Tabs>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };

// A wide panel, such as above a report: its text fills the row while the list fits its tabs.
export const Wide: Story = {
  tags: ['!dev'],
  parameters: { wide: true },
  args: {
    items: items.map((item) =>
      item.value === 'account'
        ? {
            ...item,
            panel: panel(
              'Your name and your email, as they appear on your reports and in the emails we send you.',
            ),
          }
        : item,
    ),
  },
};

export const Invalid: Story = {
  tags: ['!dev'],
  args: {
    items: items.map((item) => (item.value === 'password' ? { ...item, invalid: true } : item)),
  },
};

export const Marked: Story = {
  tags: ['!dev'],
  args: {
    items: items.map((item) => (item.value === 'account' ? { ...item, mark: 'complete' } : item)),
  },
};

export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    items: items.map((item) =>
      item.value === 'permissions'
        ? { ...item, disabled: true, disabledReason: 'Only the owner can change permissions' }
        : item,
    ),
  },
};

export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['[role="tab"][data-state="inactive"]'] } },
};

export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['[role="tab"][data-state="active"]'] } },
};
