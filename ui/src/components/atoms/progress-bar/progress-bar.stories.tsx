import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProgressBar } from '@/components/atoms/progress-bar';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/ProgressBar',
  component: ProgressBar,
  tags: ['beta'],
  args: { label: 'Pages read', max: 20, value: 8, valueText: '8 of 20 pages' },
  decorators: [
    (Story) => (
      <div className="w-64 py-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof ProgressBar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Minimum: Story = {
  tags: ['!dev'],
  args: { minimum: 12, valueText: '8 of 20 pages, minimum 12' },
};
export const MinimumAndGoal: Story = {
  tags: ['!dev'],
  args: { minimum: 12, goalMarker: true, valueText: '8 of 20 pages, minimum 12' },
};
export const Pace: Story = {
  tags: ['!dev'],
  args: { pace: 11, tone: 'warning', valueText: '8 of 20 pages, 11 expected by now' },
};
export const Success: Story = {
  tags: ['!dev'],
  args: { value: 14, minimum: 12, tone: 'success', valueText: '14 of 20 pages, minimum 12' },
};
export const Achievement: Story = {
  tags: ['!dev'],
  args: { value: 23, tone: 'achievement', valueText: '23 of 20 pages, target reached' },
};
export const Warning: Story = {
  tags: ['!dev'],
  args: { tone: 'warning', valueText: '8 of 20 pages, behind pace' },
};
export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Empty: Story = { tags: ['!dev'], args: { value: 0, valueText: '0 of 20 pages' } };
export const Complete: Story = {
  tags: ['!dev'],
  args: { value: 20, tone: 'achievement', valueText: '20 of 20 pages, target reached' },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, valueText: '8 of 20 pages, goal closed' },
};
