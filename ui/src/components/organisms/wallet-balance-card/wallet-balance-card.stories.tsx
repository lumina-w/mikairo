import type { Meta, StoryObj } from '@storybook/react-vite';
import { History } from 'lucide-react';
import { Button } from '@/components/atoms/button/button';
import { Chip } from '@/components/atoms/chip/chip';
import { WalletBalanceCard } from '@/components/organisms/wallet-balance-card';

const earn = ['+2 minimum', '+5 goal', '+10 session', '+20 to +100 milestones'];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/WalletBalanceCard',
  component: WalletBalanceCard,
  tags: ['beta'],
  args: {
    title: 'Balance',
    balance: 120,
    balanceLabel: '120 coins',
    locale: 'en-US',
    waysToEarn: earn.map((way) => (
      <Chip key={way} kind="static">
        {way}
      </Chip>
    )),
  },
  argTypes: { waysToEarn: { control: false }, actions: { control: false } },
  decorators: [
    (Story) => (
      <div className="w-80 max-w-full p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof WalletBalanceCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const BalanceOnly: Story = { tags: ['!dev'], args: { waysToEarn: undefined } };
export const WithAction: Story = {
  tags: ['!dev'],
  args: {
    actions: (
      <Button variant="secondary" icon={History}>
        See activity
      </Button>
    ),
  },
};
export const Zero: Story = {
  tags: ['!dev'],
  args: { balance: 0, balanceLabel: '0 coins' },
};
export const Spanish: Story = {
  tags: ['!dev'],
  args: {
    title: 'Saldo',
    balance: 12400,
    balanceLabel: '12.400 monedas',
    locale: 'es-CO',
    waysToEarn: ['+2 mínimo', '+5 objetivo', '+10 sesión', '+20 a +100 hitos'].map((way) => (
      <Chip key={way} kind="static">
        {way}
      </Chip>
    )),
  },
};
