import type { Meta, StoryObj } from '@storybook/react-vite';
import { Plus, Settings } from 'lucide-react';
import { Button, IconButton, type ButtonVariant } from '@/shared/ui/atoms/button';

const meta = { title: 'Atoms/Button', component: Button } satisfies Meta<typeof Button>;
export default meta;
type Story = StoryObj<typeof meta>;

const variants: ButtonVariant[] = [
  'primary',
  'secondary',
  'outline',
  'ghost',
  'danger',
  'dangerGhost',
  'ember',
];

export const Variants: Story = {
  args: { children: 'Guardar' },
  render: (args) => (
    <div className="flex flex-col gap-4">
      {variants.map((variant) => (
        <div key={variant} className="flex flex-wrap items-center gap-3">
          <Button {...args} variant={variant}>
            {variant}
          </Button>
          <Button {...args} variant={variant} icon={<Plus size={18} aria-hidden="true" />}>
            Con icono
          </Button>
          <Button {...args} variant={variant} disabled>
            Deshabilitado
          </Button>
          <Button {...args} variant={variant} loading loadingLabel="Guardando…">
            Cargando
          </Button>
        </div>
      ))}
    </div>
  ),
};

export const Sizes: Story = {
  args: { children: 'Botón' },
  render: (args) => (
    <div className="flex flex-wrap items-center gap-3">
      {([40, 44, 48, 52] as const).map((size) => (
        <Button key={size} {...args} size={size}>
          {size} px
        </Button>
      ))}
      <IconButton label="Ajustes">
        <Settings size={20} strokeWidth={1.75} aria-hidden="true" />
      </IconButton>
      <IconButton label="Ajustes" shape="circle">
        <Settings size={20} strokeWidth={1.75} aria-hidden="true" />
      </IconButton>
    </div>
  ),
};
