import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { LimitProposalCard } from '@/components/molecules/limit-proposal-card';

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-md">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/LimitProposalCard',
  component: LimitProposalCard,
  tags: ['beta'],
  args: {
    title: 'Lower the limit of Smoking?',
    periodStart: '2026-12-14',
    periodLabel: (date: string) => `Week of ${date} approved`,
    currentLimit: 5,
    proposedLimit: 3,
    currentLabel: 'Current limit',
    proposedLabel: 'Proposed',
    formatLimit: (text: string, value: number) =>
      `${text} ${value === 1 ? 'cigarette' : 'cigarettes'}`,
    description: 'Your highest day this week was 3. The new limit applies from next week.',
    locale: 'en-US',
    acceptLabel: 'Lower to 3',
    dismissLabel: 'Not now',
    onAccept: () => undefined,
    onDismiss: () => undefined,
  },
  argTypes: {
    formatLimit: { control: false },
    periodLabel: { control: false },
    onAccept: { control: false },
    onDismiss: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof LimitProposalCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Minutes: Story = {
  tags: ['!dev'],
  args: {
    title: 'Lower the limit of Social media?',
    currentLimit: 90,
    proposedLimit: 60,
    formatLimit: (text: string) => `${text} min`,
    description: undefined,
    acceptLabel: 'Lower to 60 min',
  },
};

export const WithoutDescription: Story = { tags: ['!dev'], args: { description: undefined } };

export const AcceptBlocked: Story = {
  tags: ['!dev'],
  args: { acceptDisabledReason: 'Available when you are back online' },
};

export const AcceptFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['[data-part="actions"] button:last-child'] } },
};

export const Spanish: Story = {
  tags: ['!dev'],
  args: {
    title: '¿Bajar el límite de Fumar?',
    periodLabel: (date: string) => `Semana del ${date} aprobada`,
    currentLabel: 'Límite actual',
    proposedLabel: 'Propuesto',
    formatLimit: (text: string, value: number) =>
      `${text} ${value === 1 ? 'cigarrillo' : 'cigarrillos'}`,
    description:
      'Tu día más alto de la semana fue 3. El nuevo límite rige desde la próxima semana.',
    locale: 'es-CO',
    acceptLabel: 'Bajar a 3',
    dismissLabel: 'Ahora no',
  },
};
