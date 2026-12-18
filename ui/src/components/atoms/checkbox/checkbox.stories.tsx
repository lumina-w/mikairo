import type { Meta, StoryObj } from '@storybook/react-vite';
import { Checkbox } from '@/components/atoms/checkbox';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Checkbox',
  component: Checkbox,
  tags: ['beta'],
  args: { 'aria-label': 'I accept the terms' },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Checked: Story = { tags: ['!dev'], args: { defaultChecked: true } };
export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: true } } };
export const Focus: Story = { tags: ['!dev'], parameters: { pseudo: { focusVisible: true } } };
export const Invalid: Story = { tags: ['!dev'], args: { invalid: true } };
export const Disabled: Story = { tags: ['!dev'], args: { disabled: true } };
export const DisabledChecked: Story = {
  tags: ['!dev'],
  args: { disabled: true, defaultChecked: true },
};
