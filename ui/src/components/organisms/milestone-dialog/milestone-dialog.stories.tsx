import type { Meta, StoryObj } from '@storybook/react-vite';
import { MilestoneDialog } from '@/components/organisms/milestone-dialog';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews render the card in place (`inline`): several modal dialogs cannot share one page.
const meta = {
  title: 'Organisms/MilestoneDialog',
  component: MilestoneDialog,
  tags: ['beta'],
  args: {
    open: true,
    inline: true,
    closeLabel: 'Close',
    kicker: 'Milestone · 7 days',
    title: '7 days in a row of Water',
    message: '7 days in a row. Keep going!',
    next: 'Next milestone: 14 days',
    locale: 'en-US',
    continueLabel: 'Keep going',
    onContinue: () => undefined,
    onClose: () => undefined,
  },
  argTypes: {
    onClose: { control: false },
    onContinue: { control: false },
    queue: { control: false },
  },
  decorators: [
    (Story) => (
      <div className="p-2">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof MilestoneDialog>;

export default meta;
type Story = StoryObj<typeof MilestoneDialog>;

export const Playground: Story = {};

export const BuildWeeks: Story = {
  tags: ['!dev'],
  args: {
    kicker: 'Milestone · 4 weeks',
    title: '4 weeks in a row of Gym',
    message: '4 weeks in a row. Keep going!',
    next: 'Next milestone: 12 weeks',
  },
};

export const Quit: Story = {
  tags: ['!dev'],
  args: {
    variant: 'quit',
    kicker: 'Milestone · 30 days',
    title: '30 days without Smoking',
    message: '30 days clean. Keep it up!',
    next: 'Next milestone: 90 days',
  },
};

export const QuitMonths: Story = {
  tags: ['!dev'],
  args: {
    variant: 'quit',
    kicker: 'Milestone · 3 months',
    title: '3 months without Social media at night',
    message: '3 months clean. Keep it up!',
    next: 'Next milestone: 6 months',
  },
};

export const Queued: Story = {
  tags: ['!dev'],
  args: {
    queue: { position: 1, total: 3, label: (position, total) => `${position} of ${total}` },
  },
};

export const WithoutExtras: Story = {
  tags: ['!dev'],
  args: { next: undefined },
};

export const Spanish: Story = {
  tags: ['!dev'],
  args: {
    closeLabel: 'Cerrar',
    kicker: 'Hito · 7 días',
    title: '7 días seguidos de Agua',
    message: '7 días seguidos. ¡Sigue así!',
    next: 'Próximo hito: 14 días',
    locale: 'es-CO',
    continueLabel: 'Seguir',
  },
};
