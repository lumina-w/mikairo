import type { Meta, StoryObj } from '@storybook/react-vite';
import { BottomNav } from '@/shared/ui/organisms/bottom-nav';
import { HeaderBar } from '@/shared/ui/organisms/header-bar';
import { SideNav } from '@/shared/ui/organisms/side-nav';

const meta = {
  title: 'Organisms/Navigation',
  component: HeaderBar,
  args: {
    weekTitle: 'Semana 46',
    weekRange: '9 al 15 nov',
    coins: 145,
    locale: 'es',
    theme: 'system',
    preferencesPending: false,
    onLocaleChange: () => undefined,
    onThemeChange: () => undefined,
    sync: { state: 'synced', online: true, pendingCount: 0 },
  },
} satisfies Meta<typeof HeaderBar>;
export default meta;
type Story = StoryObj<typeof meta>;

export const Header: Story = {};
export const HeaderOfflinePending: Story = {
  args: { sync: { state: 'pending', online: false, pendingCount: 2 } },
};
export const Sidebar: Story = { render: () => <SideNav /> };
export const Bottom: Story = {
  render: () => <BottomNav />,
  parameters: { viewport: { defaultViewport: 'mobile390' } },
};
