import type { Meta, StoryObj } from '@storybook/react-vite';
import * as Svg from '@/shared/ui/atoms/svg.gen';

const meta = {
  title: 'Atoms/Brand assets',
  component: Svg.CoinIcon,
} satisfies Meta<typeof Svg.CoinIcon>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Brand: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-4">
        <Svg.CoinIcon />
        <Svg.CoinOutlineIcon />
        <Svg.KairoMarkIcon />
        <Svg.ProgressMarkersIcon />
      </div>
      <div className="flex flex-wrap gap-4 [&>svg]:size-24">
        <Svg.EmptyTodayIllustration />
        <Svg.EmptySessionsIllustration />
        <Svg.EmptyDashboardIllustration />
        <Svg.EmptyArchiveIllustration />
        <Svg.VerifyEmailIllustration />
        <Svg.NotificationsBlockedIllustration />
        <Svg.SessionsLockedCalendarIllustration />
        <Svg.MilestoneStreakIllustration />
        <Svg.MilestoneCleanDaysIllustration />
        <Svg.MilestoneConsolidatedIllustration />
      </div>
    </div>
  ),
};
