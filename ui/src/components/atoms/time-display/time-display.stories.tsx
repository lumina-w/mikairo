import type { Meta, StoryObj } from '@storybook/react-vite';
import { TimeDisplay } from '@/components/atoms/time-display';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/TimeDisplay',
  component: TimeDisplay,
  tags: ['beta'],
  args: { value: 1878, label: '31 minutes 18 seconds left', locale: 'en' },
} satisfies Meta<typeof TimeDisplay>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Hours: Story = {
  tags: ['!dev'],
  args: { value: 4512, label: '1 hour 15 minutes 12 seconds' },
};
export const ForcedHours: Story = {
  tags: ['!dev'],
  args: { value: 1878, format: 'h:mm:ss', label: '31 minutes 18 seconds' },
};
export const MinutesPastHour: Story = {
  tags: ['!dev'],
  args: { value: 4500, format: 'mm:ss', label: '75 minutes' },
};
export const Mono: Story = { tags: ['!dev'], args: { font: 'mono' } };
export const MonoHours: Story = {
  tags: ['!dev'],
  args: { font: 'mono', value: 4512, label: '1 hour 15 minutes 12 seconds' },
};
export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Medium: Story = { tags: ['!dev'], args: { size: 'md' } };
export const ExtraLarge: Story = { tags: ['!dev'], args: { size: 'xl' } };
export const Zero: Story = { tags: ['!dev'], args: { value: 0, label: 'No time left' } };
export const Countdown: Story = {
  tags: ['!dev'],
  args: { value: 400, unit: 'ms', rounding: 'ceil', label: '1 second left' },
};
export const Timer: Story = {
  tags: ['!dev'],
  args: { timer: true, label: '31 minutes left' },
};
export const TimerPolite: Story = {
  tags: ['!dev'],
  args: { timer: true, live: 'polite', label: '31 minutes left' },
};
