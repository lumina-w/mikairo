import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '@/shared/ui/atoms/button';
import { ConfirmDialog } from '@/shared/ui/organisms/confirm-dialog';
import { Dialog } from '@/shared/ui/organisms/dialog';
import { FocusTimer } from '@/shared/ui/organisms/focus-timer';
import { MilestoneDialog } from '@/shared/ui/organisms/milestone-dialog';
import { MiniTimer } from '@/shared/ui/organisms/mini-timer';
import { StreakShieldCard } from '@/shared/ui/organisms/streak-shield-card';
import { UpdateBanner } from '@/shared/ui/organisms/update-banner';

const meta = {
  title: 'Organisms/Overlays and timer',
  component: Dialog,
  args: { open: false, onClose: () => undefined, title: 'Título' },
} satisfies Meta<typeof Dialog>;
export default meta;
type Story = StoryObj<typeof meta>;

export const SheetAndConfirm: Story = {
  render: function Render() {
    const [sheet, setSheet] = useState(false);
    const [confirm, setConfirm] = useState(false);
    return (
      <div className="flex gap-3">
        <Button onClick={() => setSheet(true)}>Abrir hoja</Button>
        <Button variant="danger" onClick={() => setConfirm(true)}>
          Registrar recaída
        </Button>
        <Dialog open={sheet} onClose={() => setSheet(false)} title="Registrar tiempo manual">
          <p className="text-sm text-ink-2">Contenido de la hoja.</p>
        </Dialog>
        <ConfirmDialog
          open={confirm}
          destructive
          title="¿Registrar una recaída?"
          body="Tu racha vuelve a 0. Tu mejor racha se conserva."
          confirmLabel="Registrar recaída"
          onConfirm={() => setConfirm(false)}
          onCancel={() => setConfirm(false)}
        />
      </div>
    );
  },
};

export const Milestones: Story = {
  render: function Render() {
    const [variant, setVariant] = useState<'build' | 'quit' | 'consolidated' | null>(null);
    return (
      <div className="flex gap-3">
        <Button onClick={() => setVariant('build')}>7 días</Button>
        <Button onClick={() => setVariant('quit')}>30 días sin fumar</Button>
        <Button onClick={() => setVariant('consolidated')}>Consolidado</Button>
        {variant ? (
          <MilestoneDialog
            open
            variant={variant}
            days={variant === 'build' ? 7 : 30}
            habit="Agua"
            what="fumar"
            nextDays={14}
            onContinue={() => setVariant(null)}
            onViewArchive={() => setVariant(null)}
          />
        ) : null}
      </div>
    );
  },
};

export const Timer: Story = {
  render: () => (
    <div className="flex flex-col items-center gap-8">
      <FocusTimer
        phase="focus"
        paused={false}
        remainingSec={1878}
        phaseLengthSec={3000}
        cycle={2}
        cycles={4}
        onPause={() => undefined}
        onResume={() => undefined}
        onSkipBreak={() => undefined}
        onEnd={() => undefined}
      />
      <FocusTimer
        phase="break"
        paused={false}
        remainingSec={200}
        phaseLengthSec={300}
        cycle={2}
        cycles={4}
        size={150}
        onPause={() => undefined}
        onResume={() => undefined}
        onSkipBreak={() => undefined}
        onEnd={() => undefined}
      />
      <MiniTimer
        placement="header"
        habitTitle="Socia invisible"
        phase="focus"
        paused={false}
        remainingSec={1878}
        cycle={2}
        cycles={4}
        onTogglePause={() => undefined}
      />
    </div>
  ),
};

export const ShopAndUpdate: Story = {
  render: () => (
    <div className="flex max-w-md flex-col gap-4">
      <StreakShieldCard
        owned={1}
        price={100}
        balance={145}
        online
        body="Cubre un periodo que no se cumplió. Lo aplicas tú, hasta 48 horas después del cierre del periodo."
        onBuy={() => undefined}
      />
      <StreakShieldCard
        owned={0}
        price={100}
        balance={40}
        online
        body="Sin monedas suficientes."
        onBuy={() => undefined}
      />
      <UpdateBanner onUpdate={() => undefined} onDismiss={() => undefined} />
    </div>
  ),
};
