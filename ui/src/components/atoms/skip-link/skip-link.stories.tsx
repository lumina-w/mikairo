import type { Meta, StoryObj } from '@storybook/react-vite';
import { SkipLink } from '@/components/atoms/skip-link';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/SkipLink',
  component: SkipLink,
  tags: ['beta'],
  args: { children: 'Skip to content', targetId: 'main' },
} satisfies Meta<typeof SkipLink>;

export default meta;
type Story = StoryObj<typeof meta>;

// Out of sight until Tab gives it the focus, as in the shell.
export const Playground: Story = {};

export const Visible: Story = { tags: ['!dev'], args: { visible: true } };
export const Focus: Story = {
  tags: ['!dev'],
  args: { visible: true },
  parameters: { pseudo: { focusVisible: ['a'] } },
};
export const Hover: Story = {
  tags: ['!dev'],
  args: { visible: true },
  parameters: { pseudo: { hover: ['a'] } },
};
export const Spanish: Story = {
  tags: ['!dev'],
  args: { visible: true, children: 'Saltar al contenido' },
};
