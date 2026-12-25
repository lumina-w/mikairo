import type { Meta, StoryObj } from '@storybook/react-vite';
import { HabitCardSkeleton } from '@/components/molecules/habit-card-skeleton';
import { SkeletonRegion } from '@/components/molecules/skeleton-region';

const meta = {
  title: 'Molecules/HabitCardSkeleton',
  component: HabitCardSkeleton,
  tags: ['beta'],
  args: { className: 'w-full max-w-80' },
} satisfies Meta<typeof HabitCardSkeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const InARegion: Story = {
  tags: ['!dev'],
  render: () => (
    <SkeletonRegion label="Loading today" className="w-full max-w-80">
      <HabitCardSkeleton />
      <HabitCardSkeleton />
    </SkeletonRegion>
  ),
};
