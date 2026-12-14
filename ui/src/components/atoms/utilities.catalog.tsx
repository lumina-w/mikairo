import type { Meta, StoryObj } from '@storybook/react-vite';
import { Check, Flame, Info } from 'lucide-react';
import {
  ActionLink,
  AppName,
  Center,
  DayStatusMark,
  EmphasisText,
  Eyebrow,
  FieldLabel,
  FieldMessage,
  IconBadge,
  Inline,
  Note,
  PendingValue,
  Pill,
  ProgressRing,
  RequiredNote,
  Section,
  SectionTitle,
  Stack,
  StatusText,
  StreakPill,
  SupportingText,
  SupportEmail,
  TransactionAmount,
  UnreadIndicator,
  VisuallyHidden,
} from './index';
import { Modes, Usage } from '../../../.storybook/showcase';

const meta = {
  title: 'Atoms',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Small composable primitives for text, feedback, layout, and common product actions.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const FeedbackAndStatus: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Labels, messages, and indicators communicate feedback without taking over the page.',
      },
    },
  },
  render: () => (
    <Modes>
      <Usage
        title="Feedback and status"
        use="Reserve semantic tones for states that need to be recognized quickly."
      >
        <Stack gap="4">
          <Inline gap="2">
            <StatusText>Objetivo cumplido</StatusText>
            <StatusText tone="warning">Requiere atención</StatusText>
            <UnreadIndicator label="Novedad sin leer" />
            <StreakPill>12 días</StreakPill>
          </Inline>
          <Inline gap="2">
            <DayStatusMark status="met" />
            <DayStatusMark status="partial" />
            <DayStatusMark status="protected" />
            <TransactionAmount positive value="25 monedas" />
            <TransactionAmount positive={false} value="10 monedas" />
          </Inline>
          <FieldLabel>
            Nombre del hábito <RequiredNote>Obligatorio</RequiredNote>
          </FieldLabel>
          <FieldMessage id="helper">Elige un nombre que te resulte claro.</FieldMessage>
          <FieldMessage id="error" tone="error">
            Este campo es obligatorio.
          </FieldMessage>
          <Note variant="break">Buen trabajo. Toma un descanso.</Note>
        </Stack>
      </Usage>
    </Modes>
  ),
};

export const CompositionAndActions: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Compose common inline actions and progress details from small primitives.',
      },
    },
  },
  render: () => (
    <Modes>
      <Usage
        title="Composition and actions"
        use="Use layout primitives to align content and actions consistently."
      >
        <Stack gap="4">
          <Center>
            <IconBadge tone="info">
              <Info aria-hidden="true" />
            </IconBadge>
          </Center>
          <Inline gap="3" variant="between">
            <SupportingText>Tiempo de enfoque</SupportingText>
            <EmphasisText>50 minutos</EmphasisText>
          </Inline>
          <ProgressRing label="Progreso semanal" max={7} value={5} valueText="5 de 7" size={64}>
            <Flame aria-hidden="true" />
          </ProgressRing>
          <Inline>
            <Pill>Semanal</Pill>
            <ActionLink href="#details">Ver detalles</ActionLink>
            <ActionLink href="#settings" variant="secondary">
              Ajustes
            </ActionLink>
          </Inline>
          <VisuallyHidden>Texto disponible para lectores de pantalla</VisuallyHidden>
          <Check aria-hidden="true" />
        </Stack>
      </Usage>
    </Modes>
  ),
};

export const PageAndDocumentationPrimitives: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Page headings and support details used to create consistent sections and documentation.',
      },
    },
  },
  render: () => (
    <Modes>
      <Usage
        title="Page primitives"
        use="Build a clear content hierarchy with section headings, supporting text, and support links."
      >
        <Section aria-labelledby="sample-section-title" rhythm="compact">
          <Stack gap="3">
            <Eyebrow>Tu espacio de enfoque</Eyebrow>
            <SectionTitle id="sample-section-title" size="section">
              Organiza tu semana
            </SectionTitle>
            <SupportingText>
              <AppName name="Mi Kairo" /> mantiene tu información organizada.
            </SupportingText>
            <PendingValue>VARIABLE_PENDIENTE</PendingValue>
            <SupportEmail email="contact@example.com">Contactar soporte</SupportEmail>
          </Stack>
        </Section>
      </Usage>
    </Modes>
  ),
};
