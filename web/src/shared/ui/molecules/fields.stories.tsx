import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { CategoryColor } from '@/shared/ui/atoms/category-dot';
import { ColorPicker } from '@/shared/ui/molecules/color-picker';
import { DayPicker } from '@/shared/ui/molecules/day-picker';
import { NumberWithUnit } from '@/shared/ui/molecules/number-with-unit';
import { RadioCard } from '@/shared/ui/molecules/radio-card';
import { SegmentedControl } from '@/shared/ui/molecules/segmented-control';
import { SelectField } from '@/shared/ui/molecules/select-field';
import { Stepper } from '@/shared/ui/molecules/stepper';
import { PasswordField, TextAreaField, TextField } from '@/shared/ui/molecules/text-field';
import { AddTimeChip, TimeChip } from '@/shared/ui/molecules/time-chip';

const meta = {
  title: 'Molecules/Fields',
  component: TextField,
  args: { label: 'Título corto' },
} satisfies Meta<typeof TextField>;
export default meta;
type Story = StoryObj<typeof meta>;

export const TextFields: Story = {
  render: () => (
    <div className="flex max-w-sm flex-col gap-5">
      <TextField label="Título corto" placeholder="Ej.: Tomar agua" helper="Así aparece en Hoy." />
      <TextField
        label="Con contador"
        maxLength={40}
        showCounter
        value="Tomar agua"
        onChange={() => undefined}
      />
      <TextField label="Con error" error="Ponle un nombre al hábito." />
      <PasswordField label="Contraseña" />
      <TextAreaField label="Descripción" helper="Para qué lo haces, en una frase." />
      <SelectField
        label="Zona horaria"
        options={[
          { value: 'America/Bogota', label: 'Bogotá (GMT−5)' },
          { value: 'Europe/Madrid', label: 'Madrid (GMT+1)' },
        ]}
      />
      <NumberWithUnit label="Mínimo" unit="L" defaultValue="1,5" />
      <NumberWithUnit
        label="Objetivo"
        unit="L"
        defaultValue="1"
        error="El objetivo (1) no puede ser menor que el mínimo (1,5)."
      />
    </div>
  ),
};

export const Choices: Story = {
  render: function Render() {
    const [period, setPeriod] = useState<'week' | 'month' | 'quarter'>('week');
    const [days, setDays] = useState([1, 3, 5]);
    const [color, setColor] = useState<CategoryColor>('blue');
    const [value, setValue] = useState(1.5);
    const [link, setLink] = useState('free');
    return (
      <div className="flex max-w-md flex-col gap-6">
        <SegmentedControl
          label="Periodo"
          value={period}
          onChange={setPeriod}
          options={[
            { value: 'week', label: 'Semana' },
            { value: 'month', label: 'Mes' },
            { value: 'quarter', label: 'Trimestre' },
          ]}
        />
        <DayPicker label="Días" value={days} onChange={setDays} />
        <ColorPicker label="Color" value={color} onChange={setColor} />
        <Stepper
          value={value}
          step={0.25}
          unitLabel="L"
          decreaseLabel="Restar 0,25 L"
          increaseLabel="Sumar 0,25 L"
          onChange={setValue}
        />
        <div className="flex flex-wrap gap-2">
          <TimeChip
            time="07:50"
            removeLabel="Quitar recordatorio 07:50"
            onRemove={() => undefined}
          />
          <AddTimeChip label="Agregar horario" onClick={() => undefined} />
        </div>
        <div role="radiogroup" aria-label="Vínculo" className="flex flex-col gap-2">
          <RadioCard
            name="link"
            value="free"
            checked={link === 'free'}
            onChange={setLink}
            title="Libre"
            description="A lo largo del día, como tomar agua."
          />
          <RadioCard
            name="link"
            value="calendar"
            checked={link === 'calendar'}
            onChange={setLink}
            title="Calendario"
            description="Ligado a bloques. Permite Sesiones."
          />
        </div>
      </div>
    );
  },
};
