import type { Meta, StoryObj } from '@storybook/react-vite';
import { UpdateNotice } from '@/components/molecules/update-notice';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
// The previews draw the notice in the flow (`inline`); a product lets it float over the page.
const meta = {
  title: 'Molecules/UpdateNotice',
  component: UpdateNotice,
  tags: ['beta'],
  args: {
    title: 'A new version is ready',
    children: 'Update now to get the latest changes. Your logs stay on this device.',
    laterLabel: 'Later',
    updateLabel: 'Update now',
    onLater: () => undefined,
    onUpdate: () => undefined,
    inline: true,
  },
  argTypes: { inline: { control: false } },
} satisfies Meta<typeof UpdateNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WaitingForSession: Story = {
  tags: ['!dev'],
  args: {
    children: 'It updates when your focus session ends, so the session is not cut.',
    updateDisabledReason: 'It updates when your focus session ends.',
  },
};

export const LongText: Story = {
  tags: ['!dev'],
  args: {
    title: 'Una nueva versión de la aplicación está lista para instalarse',
    children:
      'Actualiza ahora para tener los últimos cambios. Tus registros siguen guardados en este dispositivo.',
    laterLabel: 'Más tarde',
    updateLabel: 'Actualizar ahora',
  },
};

export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button:last-of-type'] } },
};

export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button:last-of-type'] } },
};
