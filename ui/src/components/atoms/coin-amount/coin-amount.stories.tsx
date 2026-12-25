import type { Meta, StoryObj } from '@storybook/react-vite';
import { CoinAmount } from '@/components/atoms/coin-amount';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/CoinAmount',
  component: CoinAmount,
  tags: ['beta'],
  args: { amount: 20, label: '20 coins earned', locale: 'en-US' },
} satisfies Meta<typeof CoinAmount>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Spent: Story = {
  tags: ['!dev'],
  args: { amount: -40, label: '40 coins spent' },
};
export const Zero: Story = {
  tags: ['!dev'],
  args: { amount: 0, label: 'No coins' },
};
export const Locale: Story = {
  tags: ['!dev'],
  args: { amount: 1500, locale: 'es-CO', label: '1500 monedas ganadas' },
};
