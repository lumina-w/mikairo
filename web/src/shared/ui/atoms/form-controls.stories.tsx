import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Checkbox } from '@/shared/ui/atoms/checkbox';
import { Input, Textarea } from '@/shared/ui/atoms/input';
import { FieldMessage, Label } from '@/shared/ui/atoms/label';
import { Radio } from '@/shared/ui/atoms/radio';
import { Switch } from '@/shared/ui/atoms/switch';

const meta = { title: 'Atoms/Form controls', component: Input } satisfies Meta<typeof Input>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Inputs: Story = {
  render: () => (
    <div className="flex max-w-sm flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="a">Correo</Label>
        <Input id="a" placeholder="tu@correo.com" />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="b">Con error</Label>
        <Input id="b" aria-invalid defaultValue="sin arroba" aria-describedby="b-msg" />
        <FieldMessage id="b-msg" tone="error">
          Ese correo no parece válido.
        </FieldMessage>
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="c">Denso (44 px)</Label>
        <Input id="c" dense />
      </div>
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="d">Descripción</Label>
        <Textarea id="d" />
      </div>
    </div>
  ),
};

export const Toggles: Story = {
  render: function Render() {
    const [on, setOn] = useState(true);
    return (
      <div className="flex flex-col gap-4">
        <label className="flex items-center gap-3 text-sm">
          <Checkbox defaultChecked /> Marcado
        </label>
        <label className="flex items-center gap-3 text-sm">
          <Checkbox /> Sin marcar
        </label>
        <label className="flex items-center gap-3 text-sm">
          <Radio name="r" defaultChecked /> Opción A
        </label>
        <label className="flex items-center gap-3 text-sm">
          <Radio name="r" /> Opción B
        </label>
        <div className="flex items-center gap-2 text-sm">
          <span id="sw">Recordatorios</span>
          <Switch aria-labelledby="sw" checked={on} onCheckedChange={setOn} />
          <Switch
            aria-label="Deshabilitado"
            checked={false}
            onCheckedChange={() => undefined}
            disabled
          />
        </div>
      </div>
    );
  },
};
