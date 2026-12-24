import type { Meta, StoryObj } from '@storybook/react-vite';
import { CategoryDot, categoryColors } from '@/components/atoms/category-dot';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/CategoryDot',
  component: CategoryDot,
  tags: ['beta'],
  args: { color: 'teal' },
  argTypes: { color: { control: 'select', options: categoryColors } },
} satisfies Meta<typeof CategoryDot>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const CalendarColour: Story = {
  tags: ['!dev'],
  args: { color: undefined, hex: '#039be5' },
  render: (args) => (
    <span className="inline-flex items-center gap-1.5 text-xs font-(weight:--mk-font-weight-medium) text-fg-muted">
      <CategoryDot {...args} />
      Work calendar
    </span>
  ),
};
export const Medium: Story = { tags: ['!dev'], args: { size: 'md' } };
export const Labelled: Story = { tags: ['!dev'], args: { color: 'rose', label: 'Health' } };
export const Palette: Story = {
  tags: ['!dev'],
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      {categoryColors.map((color) => (
        <CategoryDot key={color} size={args.size} color={color} />
      ))}
    </div>
  ),
};
export const InMetaRow: Story = {
  tags: ['!dev'],
  render: (args) => (
    <span className="inline-flex items-center gap-1.5 text-xs font-(weight:--mk-font-weight-medium) text-fg-muted">
      <CategoryDot {...args} />
      Health
    </span>
  ),
};
export const InLegend: Story = {
  tags: ['!dev'],
  args: { size: 'md' },
  render: (args) => (
    <span className="inline-flex items-center gap-2 text-sm text-fg">
      <CategoryDot {...args} />
      Work
    </span>
  ),
};
