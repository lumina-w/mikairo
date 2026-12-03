import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  CategoryDot,
  MikairoIsotype,
  ProgressBar,
  Skeleton,
  StatusPill,
  StreakFlame,
} from './index';
import { Modes, Usage } from '../../../.storybook/showcase';

const meta = {
  title: 'Atoms',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: 'Status, progress, loading, and brand primitives for product interfaces.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Statuses: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Compact labels communicate the current state of a habit or synchronization process.',
      },
    },
  },
  render: () => (
    <Modes>
      <Usage title="Status" use="Choose the label that reflects the current progress state.">
        <StatusPill label="Pendiente" status="pending" />
        <StatusPill label="En progreso" status="in-progress" />
        <StatusPill label="Mínimo cumplido" status="min-met" />
        <StatusPill label="Objetivo cumplido" status="goal-met" />
        <StatusPill label="Sin sincronizar" status="pending-sync" />
      </Usage>
    </Modes>
  ),
};

export const ProgressAndStreak: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Show progress toward a goal and the number of consecutive active days.',
      },
    },
  },
  render: () => (
    <Modes>
      <Usage
        title="Progress and streak"
        use="Keep progress values explicit and provide an accessible label for streak counts."
      >
        <div className="flex w-full flex-col gap-6">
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
      </Usage>
    </Modes>
  ),
};

export const SurfaceAndBrand: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Brand identity, category markers, and skeleton placeholders for loading content.',
      },
    },
  },
  render: () => (
    <Modes>
      <Usage
        title="Brand and loading"
        use="Use the Mikairo isotype with category color and skeletons that match the shape of incoming content."
      >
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
      </Usage>
    </Modes>
  ),
};
