import type { Meta, StoryObj } from '@storybook/react-vite';
import { categoryColors } from '@/shared/ui/atoms/category-colors';
import { CategoryDot } from '@/shared/ui/atoms/category-dot';
import { Chip } from '@/shared/ui/atoms/chip';
import { Isotype, Logo } from '@/shared/ui/atoms/logo';
import { ProgressBar } from '@/shared/ui/atoms/progress-bar';
import { Skeleton } from '@/shared/ui/atoms/skeleton';
import { StatusPill, type PillKind } from '@/shared/ui/atoms/status-pill';
import { StreakFlame } from '@/shared/ui/atoms/streak-flame';
import * as Svg from '@/shared/ui/atoms/svg.gen';

const meta = {
  title: 'Atoms/Indicators',
  component: StatusPill,
  args: { kind: 'pending' },
} satisfies Meta<typeof StatusPill>;
export default meta;
type Story = StoryObj<typeof meta>;

const kinds: PillKind[] = [
  'pending',
  'in-progress',
  'min-met',
  'goal-met',
  'missed',
  'protected',
  'pending-sync',
  'at-risk',
];

export const StatusPills: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      {kinds.map((kind) => (
        <StatusPill key={kind} kind={kind} />
      ))}
    </div>
  ),
};

export const ProgressBars: Story = {
  render: () => (
    <div className="flex max-w-sm flex-col gap-6">
      {[0, 0.6, 1.5, 2].map((value) => (
        <ProgressBar
          key={value}
          value={value}
          min={1.5}
          goal={2}
          label="Agua"
          valueText={`${value} L de 2 L, mínimo 1,5 L`}
        />
      ))}
      <ProgressBar
        value={0.4}
        min={1.5}
        goal={2}
        tone="muted"
        label="No cumplido"
        valueText="0,4 L"
      />
      <ProgressBar value={0.4} min={1.5} goal={2} tone="gold" label="Protegido" valueText="0,4 L" />
    </div>
  ),
};

export const StreakFlames: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-4">
      {[0, 3, 12, 45, 120].map((days) => (
        <StreakFlame key={days} days={days} />
      ))}
    </div>
  ),
};

export const Chips: Story = {
  render: () => (
    <div className="flex flex-wrap gap-2">
      <Chip>Todas</Chip>
      <Chip selected>Seleccionado</Chip>
      <Chip selected outlined showCheck>
        Salud
      </Chip>
      <Chip size={44} selected>
        25/5
      </Chip>
      <Chip size={44}>50/10</Chip>
    </div>
  ),
};

export const CategoryPalette: Story = {
  render: () => (
    <div className="flex flex-wrap gap-3">
      {categoryColors.map((color) => (
        <span key={color} className="inline-flex items-center gap-1.5 text-xs">
          <CategoryDot color={color} size={10} />
          {color}
        </span>
      ))}
    </div>
  ),
};

export const Brand: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <Isotype size={40} title="Mi Kairo" />
        <span className="text-primary">
          <Isotype size={40} variant="mono" />
        </span>
        <span className="rounded-card bg-primary p-2">
          <Isotype size={40} variant="on-primary" />
        </span>
        <Logo />
      </div>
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

export const Skeletons: Story = {
  render: () => (
    <div className="flex max-w-sm flex-col gap-2">
      <Skeleton className="h-4 w-1/2" />
      <Skeleton className="h-4 w-1/3" />
      <Skeleton className="size-11 rounded-full" />
    </div>
  ),
};
