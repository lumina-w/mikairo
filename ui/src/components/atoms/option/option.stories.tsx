import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Languages } from 'lucide-react';
import { Option } from '@/components/atoms/option';

// An option only exists inside a listbox, here a named one as wide as a select's list. Typed on
// its own: inferred inline, the union of Option's props collapses the story args to never.
const inListbox: Decorator = (Story) => (
  <div role="listbox" aria-label="Week start" className="mx-auto w-72 rounded-card bg-surface p-1">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Option',
  component: Option,
  tags: ['beta'],
  args: { children: 'Monday', id: 'week-start-monday', value: 'monday' },
  argTypes: { icon: { control: false } },
  decorators: [inListbox],
} satisfies Meta<typeof Option>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['[role=option]'] } },
};
export const Active: Story = { tags: ['!dev'], args: { active: true } };
export const Selected: Story = { tags: ['!dev'], args: { selected: true } };
export const ActiveSelected: Story = { tags: ['!dev'], args: { active: true, selected: true } };
export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Not available in your region' },
};
export const WithDescription: Story = {
  tags: ['!dev'],
  args: {
    children: 'Bogotá',
    description: 'UTC-5',
    id: 'timezone-bogota',
    value: 'America/Bogota',
  },
};
export const WithIcon: Story = {
  tags: ['!dev'],
  args: { children: 'Español', icon: Languages, id: 'language-es', lang: 'es', value: 'es' },
};
export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
