import type { Meta, StoryObj } from '@storybook/react-vite';
import { Skeleton } from '@/components/atoms/skeleton';
import { SkeletonRegion } from '@/components/molecules/skeleton-region';

const meta = {
  title: 'Molecules/SkeletonRegion',
  component: SkeletonRegion,
  tags: ['beta'],
  args: {
    label: 'Loading your profile',
    className: 'w-full max-w-72',
    children: (
      <>
        <div className="flex items-center gap-3">
          <Skeleton shape="circle" />
          <Skeleton width="50%" />
        </div>
        <Skeleton shape="block" />
      </>
    ),
  },
} satisfies Meta<typeof SkeletonRegion>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const List: Story = {
  tags: ['!dev'],
  args: {
    label: 'Loading the list',
    children: (
      <>
        <Skeleton width="80%" />
        <Skeleton width="65%" />
        <Skeleton width="72%" />
      </>
    ),
  },
};
