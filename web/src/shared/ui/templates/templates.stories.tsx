import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/shared/ui/atoms/button';
import { OnboardingTemplate } from '@/shared/ui/templates/onboarding-template';
import { Page } from '@/shared/ui/templates/page';
import { SettingsTemplate } from '@/shared/ui/templates/settings-template';

const meta = {
  title: 'Templates/Layouts',
  component: Page,
  args: { title: 'Hoy', children: null },
} satisfies Meta<typeof Page>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Onboarding: Story = {
  render: () => (
    <OnboardingTemplate
      step={1}
      title="Hagamos Mi Kairo tuyo"
      subtitle="Tres datos para que tus días y semanas cuadren con tu vida."
      skipTo="/today"
    >
      <Button size={48} fullWidth>
        Continuar
      </Button>
    </OnboardingTemplate>
  ),
};

export const Settings: Story = {
  render: () => (
    <SettingsTemplate
      navLabel="Ajustes"
      nav={[
        { to: '/settings', label: 'Perfil', end: true },
        { to: '/settings/calendar', label: 'Calendario' },
      ]}
    >
      <p>Contenido</p>
    </SettingsTemplate>
  ),
};
