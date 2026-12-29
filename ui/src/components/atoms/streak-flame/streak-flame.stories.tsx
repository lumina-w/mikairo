import type { Meta, StoryObj } from '@storybook/react-vite';
import { StreakFlame } from '@/components/atoms/streak-flame';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/StreakFlame',
  component: StreakFlame,
  tags: ['beta'],
  args: { count: 14, label: '14 day streak' },
} satisfies Meta<typeof StreakFlame>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Unlit: Story = { tags: ['!dev'], args: { count: 0, label: 'No streak' } };
export const Starting: Story = { tags: ['!dev'], args: { count: 3, label: '3 day streak' } };
export const Week: Story = { tags: ['!dev'], args: { count: 12, label: '12 day streak' } };
export const Month: Story = { tags: ['!dev'], args: { count: 45, label: '45 day streak' } };
export const Season: Story = { tags: ['!dev'], args: { count: 120, label: '120 day streak' } };
export const Weeks: Story = {
  tags: ['!dev'],
  args: { count: 13, label: '13 week streak', unit: 'weeks' },
};
export const Months: Story = {
  tags: ['!dev'],
  args: { count: 4, label: '4 month streak', unit: 'months' },
};
export const Grow: Story = {
  tags: ['!dev'],
  args: { count: 15, grow: true, label: '15 day streak' },
};
export const Localized: Story = {
  tags: ['!dev'],
  args: { count: 1200, label: 'Racha de 1200 días', locale: 'es-CO' },
};

/** The unit in words, where nothing near the flame says what it counts, such as the top bar. */
export const WithUnit: Story = {
  tags: ['!dev'],
  args: { count: 4, unit: 'months', unitLabel: 'months', label: '4 month streak' },
};
