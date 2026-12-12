import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import {
  Button,
  Chip,
  Checkbox,
  Radio,
  Select,
  Separator,
  Switch,
  Textarea,
  TextInput,
  TimeInput,
} from './index';
import { Icon } from './icon';
import { Modes, Usage } from '../../../.storybook/showcase';

const meta = {
  title: 'Atoms',
  component: Button,
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Interactive controls for actions, form input, selection, and visual separation.',
      },
    },
  },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

const buttonTiers = [
  {
    title: 'Primary action',
    variants: [
      {
        variant: 'primary',
        use: 'The one main action of a view or section, such as saving a habit or starting a session.',
      },
    ],
  },
  {
    title: 'Secondary actions',
    variants: [
      {
        variant: 'secondary',
        use: 'An alternative next to the primary action, with lower visual emphasis.',
      },
      {
        variant: 'outline',
        use: 'A secondary action that needs a clear boundary on a busy or varied surface.',
      },
      {
        variant: 'ghost',
        use: 'A low-emphasis action for toolbars, cards, and compact content areas.',
      },
    ],
  },
  {
    title: 'Destructive actions',
    variants: [
      {
        variant: 'danger',
        use: 'An important destructive action that needs strong visual emphasis.',
      },
      {
        variant: 'dangerGhost',
        use: 'A destructive action in a compact or low-emphasis context.',
      },
    ],
  },
  {
    title: 'Product emphasis',
    variants: [
      {
        variant: 'ember',
        use: 'A focused action associated with Mikairo focus sessions and the ember accent.',
      },
    ],
  },
] as const;

export const Buttons: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Use one primary action per view. Choose secondary emphasis by context; reserve danger variants for destructive actions. Sizes are sm, md, lg (default), and xl. Icons are optional; when used, place one leading icon before the label. Loading replaces that icon with a spinner.',
      },
    },
  },
  render: () => {
    const arrow = <Icon icon={ArrowRight} />;
    return (
      <Modes>
        {buttonTiers.map(({ title: tierTitle, variants }) => (
          <section className="grid gap-4" key={tierTitle}>
            <h2 className="text-base font-semibold text-ink">{tierTitle}</h2>
            {variants.map(({ variant, use }) => (
              <Usage key={variant} title={variant} use={use}>
                <Button leadingIcon={arrow} size="lg" variant={variant}>
                  Default · lg
                </Button>
                <Button leadingIcon={arrow} size="md" variant={variant}>
                  Medium
                </Button>
                <Button leadingIcon={arrow} size="sm" variant={variant}>
                  Compact
                </Button>
                <Button leadingIcon={arrow} size="xl" variant={variant}>
                  Extra large
                </Button>
                <Button disabled leadingIcon={arrow} size="lg" variant={variant}>
                  Disabled
                </Button>
                <Button loading loadingLabel="Saving" size="lg" variant={variant}>
                  Save
                </Button>
              </Usage>
            ))}
          </section>
        ))}
        <Usage
          title="Icon policy"
          use="Text-only buttons are valid when the label is self-explanatory. When an icon adds meaning or direction, use one leading icon consistently; do not mix leading and trailing placement."
        >
          <Button>Save changes</Button>
          <Button leadingIcon={arrow}>Continue</Button>
        </Usage>
      </Modes>
    );
  },
};

export const FormControls: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Inputs, selectors, and toggles for collecting a value or changing a setting.',
      },
    },
  },
  render: function Render() {
    const [enabled, setEnabled] = useState(true);
    return (
      <Modes>
        <Usage
          title="Form fields"
          use="Pair every control with a clear label and helper or error text when needed."
        >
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
        </Usage>
      </Modes>
    );
  },
};

export const Separators: Story = {
  parameters: {
    docs: {
      description: { story: 'Separate related content without adding unnecessary visual weight.' },
    },
  },
  render: () => (
    <Modes>
      <Usage
        title="Separator"
        use="Use between adjacent content groups or rows; vertical orientation is for inline groups."
      >
        <div className="flex w-full flex-col gap-4">
          <div className="flex items-center gap-4">
            <span>Hoy</span>
            <Separator orientation="vertical" />
            <span>Mañana</span>
          </div>
          <Separator />
          <span>Después</span>
        </div>
      </Usage>
    </Modes>
  ),
};
