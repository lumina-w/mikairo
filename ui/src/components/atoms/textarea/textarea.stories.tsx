import type { Meta, StoryObj } from '@storybook/react-vite';
import { Textarea } from '@/components/atoms/textarea';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Textarea',
  component: Textarea,
  tags: ['beta'],
  args: { 'aria-label': 'Note', placeholder: 'Read two chapters before work' },
} satisfies Meta<typeof Textarea>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Filled: Story = {
  tags: ['!dev'],
  args: { defaultValue: 'Read two chapters before work, then walked to the office.' },
};
export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['textarea'] } } };
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['textarea'] } },
};
export const Invalid: Story = { tags: ['!dev'], args: { invalid: true } };
export const Disabled: Story = {
  tags: ['!dev'],
  args: { ...Filled.args, disabled: true, disabledReason: 'Synced sessions keep their note' },
};
export const ReadOnly: Story = {
  tags: ['!dev'],
  args: { ...Filled.args, readOnly: true, readOnlyReason: 'This log came from your calendar' },
};
export const Tall: Story = { tags: ['!dev'], args: { rows: 6 } };
