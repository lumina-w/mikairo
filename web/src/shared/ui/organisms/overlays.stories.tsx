import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '@/shared/ui/atoms/button';
import { Dialog } from '@/shared/ui/organisms/dialog';
import { MilestoneDialog } from '@/shared/ui/organisms/milestone-dialog';
import { UpdateBanner } from '@/shared/ui/organisms/update-banner';

const meta = {
  title: 'Organisms/Overlays',
  component: Dialog,
  args: { open: false, onClose: () => undefined, title: 'Título' },
} satisfies Meta<typeof Dialog>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Sheet: Story = {
  render: function Render() {
    const [sheet, setSheet] = useState(false);
    return (
      <div className="flex gap-3">
        <Button onClick={() => setSheet(true)}>Abrir hoja</Button>
        <Dialog open={sheet} onClose={() => setSheet(false)} title="Registrar tiempo manual">
          <p className="text-sm text-ink-2">Contenido de la hoja.</p>
        </Dialog>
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

export const Update: Story = {
  render: () => (
    <div className="flex max-w-md flex-col gap-4">
      <UpdateBanner onUpdate={() => undefined} onDismiss={() => undefined} />
    </div>
  ),
};
