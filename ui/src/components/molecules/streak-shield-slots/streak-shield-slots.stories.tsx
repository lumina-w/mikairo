import type { Meta, StoryObj } from '@storybook/react-vite';
import { StreakShieldSlots } from '@/components/molecules/streak-shield-slots';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/StreakShieldSlots',
  component: StreakShieldSlots,
  tags: ['beta'],
  args: { label: '1 of 3 shields', max: 3, owned: 1 },
} satisfies Meta<typeof StreakShieldSlots>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const None: Story = {
  tags: ['!dev'],
  args: { label: '0 of 3 shields', owned: 0 },
};
export const Full: Story = {
  tags: ['!dev'],
  args: { label: '3 of 3 shields', owned: 3 },
};
export const OneUsed: Story = {
  tags: ['!dev'],
  args: { label: '1 of 3 shields, 1 used this week', owned: 1, used: 1 },
};
export const AllUsed: Story = {
  tags: ['!dev'],
  args: { label: '0 of 3 shields, 2 used this week', owned: 0, used: 2 },
};
export const Spanish: Story = {
  tags: ['!dev'],
  args: { label: '2 de 3 protectores', owned: 2 },
};
