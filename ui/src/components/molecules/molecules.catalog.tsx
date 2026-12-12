import type { Meta, StoryObj } from '@storybook/react-vite';
import { BarChart3, CalendarDays, CircleCheck, Search, ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../atoms/button';
import { Stack } from '../atoms/layout';
import {
  AccordionItem,
  Banner,
  ButtonListRow,
  CheckboxField,
  EmptyState,
  KpiCard,
  LinkListRow,
  ListGroup,
  PageHeader,
  RadioField,
  RadioGroup,
  SearchField,
  SegmentedControl,
  SelectField,
  StepList,
  TimeField,
  Tooltip,
  TextField,
} from './index';
import { Modes, Usage } from '../../../.storybook/showcase';

const meta = {
  title: 'Molecules',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Reusable interface patterns composed from Mikairo atoms and product-level content.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Feedback: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Banners and empty states explain a condition and give the user a useful next step.',
      },
    },
  },
  render: () => (
    <Modes>
      <Usage
        title="Feedback"
        use="Show a concise message and, when possible, an action that resolves the empty or exceptional state."
      >
        <Stack gap="4">
          <Banner title="Sin conexión" tone="warning">
            Tus cambios se guardarán y sincronizarán cuando vuelva la conexión.
          </Banner>
          <Banner title="Actualización lista" tone="success" icon={CircleCheck}>
            Ya puedes revisar el resumen.
          </Banner>
          <EmptyState
            action={<Button>Crear hábito</Button>}
            description="Crea tu primer hábito para organizar tu semana."
            icon={CalendarDays}
            title="Aún no tienes hábitos"
          />
        </Stack>
      </Usage>
    </Modes>
  ),
};

export const FormPatterns: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Field compositions combine labels, controls, validation, and helper text into complete form patterns.',
      },
    },
  },
  render: () => (
    <Modes>
      <Usage
        title="Form patterns"
        use="Prefer these composed fields when building product forms so labels and feedback stay consistent."
      >
        <Stack gap="4" width="medium">
          <TextField
            helper="Usa un nombre fácil de recordar."
            label="Nombre"
            placeholder="Ej. Leer"
          />
          <TextField error="Este campo es obligatorio." label="Correo electrónico" type="email" />
          <SelectField label="Frecuencia" defaultValue="daily">
            <option value="daily">Cada día</option>
            <option value="weekly">Cada semana</option>
          </SelectField>
          <TimeField label="Hora del recordatorio" defaultValue="08:00" />
          <CheckboxField
            label="Activar recordatorios"
            defaultChecked
            helper="Puedes cambiarlo cuando quieras."
          />
          <RadioGroup label="Objetivo">
            <RadioField label="Diario" name="goal" value="daily" />
            <RadioField label="Semanal" name="goal" value="weekly" />
          </RadioGroup>
          <SearchField label="Buscar hábitos" placeholder="Buscar" />
        </Stack>
      </Usage>
    </Modes>
  ),
};

export const NavigationAndData: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Headers, segmented filters, summary cards, and rows support navigation and data review.',
      },
    },
  },
  render: function Render() {
    const [period, setPeriod] = useState('week');
    const options = [
      { value: 'week', label: 'Semana' },
      { value: 'month', label: 'Mes' },
    ] as const;

    return (
      <Modes>
        <Usage
          title="Navigation and data"
          use="Combine these patterns to orient users, summarize information, and connect to related views."
        >
          <Stack gap="4">
            <PageHeader
              actions={<Button size="md">Ver informe</Button>}
              description="Revisa tu avance y mantén el ritmo."
              eyebrow="Resumen"
              title="Tu progreso"
            />
            <SegmentedControl
              label="Periodo del informe"
              onChange={setPeriod}
              options={options}
              value={period}
            />
            <KpiCard
              detail="Esta semana"
              icon={BarChart3}
              label="Tiempo de enfoque"
              value="5 h 20 min"
            />
            <LinkListRow
              description="Protege tu progreso durante un día difícil."
              href="#shield"
              leadingIcon={ShieldCheck}
              title="Escudo de racha"
            />
            <ButtonListRow
              leadingIcon={Search}
              onClick={() => undefined}
              title="Buscar en tus hábitos"
            />
            <ListGroup description="Accesos frecuentes" title="Ajustes">
              <LinkListRow href="#profile" title="Perfil" />
              <LinkListRow href="#security" title="Seguridad" />
            </ListGroup>
            <StepList
              steps={[
                { title: 'Elige un hábito', description: 'Empieza con algo pequeño.' },
                {
                  title: 'Define tu frecuencia',
                  description: 'Ajusta los días que mejor te sirven.',
                },
              ]}
              title="Configura tu espacio"
            />
            <AccordionItem title="¿Cómo se sincroniza mi progreso?">
              Tus cambios se guardan en este dispositivo y se sincronizan cuando vuelvas a tener
              conexión.
            </AccordionItem>
            <Tooltip content="Estado de tu conexión">
              <Button variant="secondary" size="md">
                Estado
              </Button>
            </Tooltip>
          </Stack>
        </Usage>
      </Modes>
    );
  },
};
