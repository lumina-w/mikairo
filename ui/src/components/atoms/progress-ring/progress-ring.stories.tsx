import type { Meta, StoryObj } from '@storybook/react-vite';
import { ProgressRing } from '@/components/atoms/progress-ring';
import { TimeDisplay } from '@/components/atoms/time-display';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/ProgressRing',
  component: ProgressRing,
  tags: ['beta'],
  args: { label: 'Week progress', value: 0.43, valueText: '3 of 7 days' },
  argTypes: { children: { control: false } },
} satisfies Meta<typeof ProgressRing>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Streak: Story = {
  tags: ['!dev'],
  args: { tone: 'streak', label: 'Focus', valueText: '31 minutes 18 seconds left' },
};
export const Subtle: Story = {
  tags: ['!dev'],
  args: { tone: 'subtle', label: 'Focus, paused', valueText: '31 minutes 18 seconds left' },
};
export const Success: Story = {
  tags: ['!dev'],
  args: { tone: 'success', value: 0.81, valueText: '81 percent of scheduled days' },
};
export const WithCentre: Story = {
  tags: ['!dev'],
  args: {
    size: 'sm',
    decorative: true,
    label: undefined,
    valueText: undefined,
    children: (
      <span className="text-lg font-(weight:--mk-font-weight-semibold) tabular-nums">43 %</span>
    ),
  },
};
export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Large: Story = {
  tags: ['!dev'],
  args: {
    size: 'lg',
    tone: 'streak',
    decorative: true,
    label: undefined,
    valueText: undefined,
    value: 0.63,
    children: <TimeDisplay value={1878} label="31 minutes 18 seconds left" />,
  },
};
export const ExtraLarge: Story = {
  tags: ['!dev'],
  args: {
    size: 'xl',
    tone: 'streak',
    decorative: true,
    label: undefined,
    valueText: undefined,
    value: 0.63,
    children: <TimeDisplay value={1878} size="xl" label="31 minutes 18 seconds left" />,
  },
};
export const Empty: Story = { tags: ['!dev'], args: { value: 0, valueText: '0 of 7 days' } };
export const Complete: Story = {
  tags: ['!dev'],
  args: { value: 1, tone: 'success', valueText: '7 of 7 days' },
};
