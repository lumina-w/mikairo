import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  Button,
  Chip,
  Checkbox,
  IconButton,
  Radio,
  Select,
  Separator,
  Switch,
  Textarea,
  TextInput,
  TimeInput,
} from './index';
import { Icon } from './icon';

const meta = {
  title: 'Atoms/Controls',
  component: Button,
  parameters: { layout: 'centered' },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Buttons: Story = {
  render: () => (
    <div className="flex flex-wrap items-center gap-3">
      <Button leadingIcon={<Icon icon={Check} />}>Guardar</Button>
      <Button variant="secondary">Cancelar</Button>
      <Button variant="outline">Ver horario</Button>
      <Button variant="ghost">Ver detalles</Button>
      <Button variant="danger">Eliminar</Button>
      <Button variant="ember">Enfoque</Button>
      <IconButton label="Cerrar">
        <Icon icon={X} />
      </IconButton>
    </div>
  ),
};

export const FormControls: Story = {
  render: function Render() {
    const [enabled, setEnabled] = useState(true);
    return (
      <div className="flex flex-col gap-4">
        <TextInput aria-label="Nombre del hábito" placeholder="Nombre del hábito" />
        <Textarea aria-label="Descripción" placeholder="Descripción" />
        <TimeInput aria-label="Hora del recordatorio" />
        <Select aria-label="Frecuencia" defaultValue="daily">
          <option value="daily">Cada día</option>
          <option value="weekly">Cada semana</option>
        </Select>
        <Checkbox label="Repetir cada semana" defaultChecked />
        <Radio label="Meta diaria" name="goal-type" defaultChecked />
        <Switch
          checked={enabled}
          label="Recordatorios activos"
          onChange={(event) => setEnabled(event.currentTarget.checked)}
        />
        <div className="flex gap-2">
          <Chip>Todos</Chip>
          <Chip selected>Favoritos</Chip>
        </div>
      </div>
    );
  },
};

export const Separators: Story = {
  render: () => (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-4">
        <span>Hoy</span>
        <Separator orientation="vertical" />
        <span>Mañana</span>
      </div>
      <Separator />
      <span>Después</span>
    </div>
  ),
};
