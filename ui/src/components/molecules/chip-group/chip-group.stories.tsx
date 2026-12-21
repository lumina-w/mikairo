import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { BookOpen, Briefcase, Dumbbell, HeartPulse, UserRound } from 'lucide-react';
import { ChipGroup, type ChipGroupOption } from '@/components/molecules/chip-group';

const categories: ChipGroupOption[] = [
  { value: 'work', label: 'Work' },
  { value: 'health', label: 'Health' },
  { value: 'learning', label: 'Learning' },
  { value: 'personal', label: 'Personal' },
  { value: 'sport', label: 'Sport' },
];

const icons = [Briefcase, HeartPulse, BookOpen, UserRound, Dumbbell];
const colors = ['blue', 'rose', 'violet', 'amber', 'green'] as const;

const setups: ChipGroupOption[] = [
  { value: '25-5', label: '25/5' },
  { value: '50-10', label: '50/10' },
  { value: 'custom', label: 'Custom' },
];

// A typed decorator: an inline one would make Storybook infer the union props as never.
const width: Decorator = (Story) => (
  <div className="w-full max-w-120">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/ChipGroup',
  component: ChipGroup,
  tags: ['beta'],
  args: { label: 'Category', options: categories },
  argTypes: { options: { control: false } },
  decorators: [width],
} satisfies Meta<typeof ChipGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const SingleSelected: Story = { tags: ['!dev'], args: { defaultValue: 'health' } };
export const Multiple: Story = {
  tags: ['!dev'],
  args: { label: 'Categories', selectionMode: 'multiple', defaultValue: ['work', 'learning'] },
};
export const MultipleEmpty: Story = {
  tags: ['!dev'],
  args: { label: 'Categories', selectionMode: 'multiple' },
};
export const WithAll: Story = {
  tags: ['!dev'],
  args: { allLabel: 'All', outlined: true },
};
export const WithAllSelected: Story = {
  tags: ['!dev'],
  args: { allLabel: 'All', outlined: true, defaultValue: 'learning' },
};
export const Outlined: Story = {
  tags: ['!dev'],
  args: { outlined: true, defaultValue: 'work' },
};
export const WithIcons: Story = {
  tags: ['!dev'],
  args: {
    options: categories.map((option, index) => ({ ...option, icon: icons[index] })),
    defaultValue: 'health',
  },
};
export const WithColors: Story = {
  tags: ['!dev'],
  args: {
    allLabel: 'All',
    outlined: true,
    options: categories.map((option, index) => ({ ...option, color: colors[index] })),
    defaultValue: 'learning',
  },
};
export const Setup: Story = {
  tags: ['!dev'],
  args: { label: 'Focus setup', options: setups, size: 'md', defaultValue: '50-10' },
};
export const AtMax: Story = {
  tags: ['!dev'],
  args: {
    label: 'Categories',
    selectionMode: 'multiple',
    max: 2,
    maxMessage: 'You can pick up to two. Unselect one to change it.',
    defaultValue: ['work', 'health'],
  },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: 'work',
    disabled: true,
    disabledReason: 'Connect your calendar first',
  },
};
export const LabelHidden: Story = { tags: ['!dev'], args: { labelHidden: true } };
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button[data-value="health"]'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  args: { defaultValue: 'health' },
  parameters: { pseudo: { focusVisible: ['button[data-value="health"]'] } },
};
