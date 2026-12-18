import type { Meta, StoryObj } from '@storybook/react-vite';
import { Button } from '@/shared/ui/atoms/button';
import { TextField } from '@/shared/ui/molecules/text-field';
import { HabitCard } from '@/shared/ui/organisms/habit-card';
import { habitFixtures } from '@/shared/ui/organisms/fixtures';
import { BottomNav } from '@/shared/ui/organisms/bottom-nav';
import { HeaderBar } from '@/shared/ui/organisms/header-bar';
import { SideNav } from '@/shared/ui/organisms/side-nav';
import { AppShellTemplate } from '@/shared/ui/templates/app-shell-template';
import { AuthTemplate } from '@/shared/ui/templates/auth-template';
import { ErrorPage } from '@/shared/ui/templates/error-page';
import { OnboardingTemplate } from '@/shared/ui/templates/onboarding-template';
import { Page } from '@/shared/ui/templates/page';
import { PageSkeleton } from '@/shared/ui/templates/page-skeleton';
import { SettingsTemplate } from '@/shared/ui/templates/settings-template';

const meta = {
  title: 'Templates/Layouts',
  component: Page,
  args: { title: 'Hoy', children: null },
} satisfies Meta<typeof Page>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Shell: Story = {
  render: () => (
    <AppShellTemplate
      sideNav={<SideNav />}
      header={
        <HeaderBar
          locale="es"
          theme="system"
          preferencesPending={false}
          onLocaleChange={() => undefined}
          onThemeChange={() => undefined}
          weekTitle="Semana 46"
          weekRange="9 al 15 nov"
          coins={145}
          sync={{ state: 'synced', online: true, pendingCount: 0 }}
        />
      }
      bottomNav={<BottomNav />}
    >
      <Page title="Hoy" heading="Buenos días, Ana">
        <div className="grid gap-3 md:grid-cols-2">
          <HabitCard
            habit={habitFixtures.quantity!}
            status="in-progress"
            detailsHref="#"
            onLog={() => undefined}
          />
          <HabitCard
            habit={habitFixtures.check!}
            status="min-met"
            detailsHref="#"
            onLog={() => undefined}
          />
        </div>
      </Page>
    </AppShellTemplate>
  ),
};

export const Auth: Story = {
  render: () => (
    <AuthTemplate title="Hola de nuevo" subtitle="Entra para seguir con tus hábitos de hoy.">
      <TextField label="Correo" type="email" />
      <Button size={48} fullWidth>
        Iniciar sesión
      </Button>
    </AuthTemplate>
  ),
};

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

export const Errors: Story = {
  render: () => (
    <ErrorPage
      code="404"
      title="Esta página no existe"
      body="Puede que el enlace esté roto."
      actions={<Button fullWidth>Ir a Hoy</Button>}
    />
  ),
};

export const Loading: Story = { render: () => <PageSkeleton /> };
