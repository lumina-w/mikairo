import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  CategoryDot,
  MikairoIsotype,
  ProgressBar,
  Skeleton,
  StatusPill,
  StreakFlame,
} from './index';

const meta = {
  title: 'Atoms/Indicators and brand',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Statuses: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-2">
      <StatusPill label="Pendiente" status="pending" />
      <StatusPill label="En progreso" status="in-progress" />
      <StatusPill label="Mínimo cumplido" status="min-met" />
      <StatusPill label="Objetivo cumplido" status="goal-met" />
      <StatusPill label="Sin sincronizar" status="pending-sync" />
    </div>
  ),
};

export const ProgressAndStreak: Story = {
  render: () => (
    <div className="flex w-80 flex-col gap-6">
      <ProgressBar
        label="Progreso del objetivo"
        max={100}
        min={60}
        value={72}
        valueText="72 de 100"
      />
      <div className="flex items-center gap-4">
        <StreakFlame days={0} label="Streak: 0 days" />
        <StreakFlame days={12} label="Streak: 12 days" />
        <StreakFlame days={45} label="Streak: 45 days" />
        <StreakFlame days={100} label="Streak: 100 days" />
      </div>
    </div>
  ),
};

export const SurfaceAndBrand: Story = {
  render: () => (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-3">
        <MikairoIsotype alt="Mikairo" />
        <CategoryDot color="teal" label="Teal category" />
        <span>Habit category</span>
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton shape="text" width="55%" />
        <Skeleton shape="text" width="30%" />
        <Skeleton shape="circle" height="44px" width="44px" />
      </div>
    </div>
  ),
};
