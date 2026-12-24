import type { Meta, StoryObj } from '@storybook/react-vite';
import { Briefcase, HeartPulse } from 'lucide-react';
import { Chip } from '@/components/atoms/chip';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Chip',
  component: Chip,
  tags: ['beta'],
  args: { children: 'Work' },
  argTypes: { icon: { control: false } },
} satisfies Meta<typeof Chip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Selected: Story = { tags: ['!dev'], args: { defaultSelected: true } };
export const Outlined: Story = { tags: ['!dev'], args: { outlined: true, children: 'Health' } };
export const OutlinedSelected: Story = {
  tags: ['!dev'],
  args: { outlined: true, defaultSelected: true, children: 'All' },
};
export const WithIcon: Story = { tags: ['!dev'], args: { icon: Briefcase } };
export const WithIconSelected: Story = {
  tags: ['!dev'],
  args: { icon: HeartPulse, defaultSelected: true, children: 'Health' },
};
export const Static: Story = { tags: ['!dev'], args: { kind: 'static' } };
export const StaticWithIcon: Story = {
  tags: ['!dev'],
  args: { kind: 'static', icon: HeartPulse, children: 'Health' },
};
export const Setup: Story = { tags: ['!dev'], args: { size: 'md', children: '25/5' } };
export const SetupSelected: Story = {
  tags: ['!dev'],
  args: { size: 'md', defaultSelected: true, children: '50/10' },
};
export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Pick a category first' },
};
export const DisabledSelected: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Pick a category first', defaultSelected: true },
};
