import type { Meta, StoryObj } from '@storybook/react-vite';
import { BarChart3, Flame, Timer } from 'lucide-react';
import { Button } from '@/shared/ui/atoms/button';
import { EmptyTodayIllustration } from '@/shared/ui/atoms/svg.gen';
import { ActionBanner, Banner } from '@/shared/ui/molecules/banner';
import { CategoryTag } from '@/shared/ui/molecules/category-tag';
import { CoinCounter } from '@/shared/ui/molecules/coin-counter';
import { EmptyState } from '@/shared/ui/molecules/empty-state';
import { HabitCardSkeleton } from '@/shared/ui/molecules/habit-card-skeleton';
import { KpiCard } from '@/shared/ui/molecules/kpi-card';
import { ListRow, ListSection } from '@/shared/ui/molecules/list-row';
import { PeriodCounter } from '@/shared/ui/molecules/period-counter';
import { StreakShieldSlots } from '@/shared/ui/molecules/streak-shield-slots';
import { SyncIndicator } from '@/shared/ui/molecules/sync-indicator';

const meta = {
  title: 'Molecules/Display',
  component: KpiCard,
  args: { label: 'Cumplimiento', value: '86 %' },
} satisfies Meta<typeof KpiCard>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Kpis: Story = {
  render: () => (
    <div className="grid max-w-3xl grid-cols-2 gap-3 md:grid-cols-3">
      <KpiCard
        label="Cumplimiento global"
        value="78 %"
        icon={BarChart3}
        delta="+6 pts vs. semana anterior"
        deltaTone="improve"
      />
      <KpiCard label="Racha más larga" value="21" icon={Flame} delta="días · Lectura" />
      <KpiCard label="Minutos de enfoque" value="640" icon={Timer} />
      <KpiCard label="Monedas ganadas" value="85" variant="coins" />
    </div>
  ),
};

export const Feedback: Story = {
  render: () => (
    <div className="flex max-w-lg flex-col gap-3">
      <Banner variant="offline">
        Sin conexión. Tus registros se guardan en este dispositivo y se sincronizan al volver.
      </Banner>
      <Banner variant="error" action={{ label: 'Reintentar', onClick: () => undefined }}>
        No pudimos sincronizar 2 registros. Siguen guardados en este dispositivo.
      </Banner>
      <Banner variant="info">Información.</Banner>
      <Banner variant="success">Sincronizado. Todo al día.</Banner>
      <ActionBanner
        icon={BarChart3}
        title="Tu reporte de la semana 46 está listo"
        description="Mira cómo te fue"
        onClick={() => undefined}
      />
      <EmptyState
        illustration={<EmptyTodayIllustration />}
        title="Empieza con un hábito"
        body="Un registro pequeño ya cuenta."
        action={<Button>Crear hábito</Button>}
      />
      <HabitCardSkeleton />
    </div>
  ),
};

export const Counters: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <CoinCounter balance={145} />
        {(['synced', 'syncing', 'pending', 'error'] as const).map((state) => (
          <SyncIndicator key={state} state={state} online pendingCount={2} showLabel />
        ))}
        <SyncIndicator state="pending" online={false} pendingCount={2} showLabel />
      </div>
      <PeriodCounter
        period="week"
        done={2}
        target={3}
        days={['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((label, i) => ({
          label,
          name: label,
          state: i < 2 ? 'done' : i % 2 ? 'scheduled' : 'not-scheduled',
        }))}
      />
      <PeriodCounter period="month" done={5} target={8} />
      <StreakShieldSlots owned={1} max={3} label="Tienes 1 de 3" />
      <CategoryTag name="Salud" color="green" />
    </div>
  ),
};

export const Rows: Story = {
  render: () => (
    <div className="max-w-lg">
      <ListSection title="Preferencias" footer="Se aplica en todos tus dispositivos.">
        <ListRow title="Idioma" value="Español" to="/settings/profile" />
        <ListRow
          title="Google Calendar"
          subtitle="Sincronizado hace 3 min"
          to="/settings/calendar"
        />
        <ListRow title="Eliminar cuenta" danger to="/settings/privacy" />
      </ListSection>
    </div>
  ),
};
