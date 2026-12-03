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

const meta = {
  title: 'Atoms/Utilities',
  parameters: { layout: 'padded' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const FeedbackAndStatus: Story = {
  render: () => (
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
  ),
};

export const CompositionAndActions: Story = {
  render: () => (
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
  ),
};

export const PageAndDocumentationPrimitives: Story = {
  render: () => (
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
  ),
};
