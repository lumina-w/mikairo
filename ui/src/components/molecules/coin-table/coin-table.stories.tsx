import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from '@/components/atoms/card';
import {
  CoinTable,
  type CoinTableLabels,
  type CoinTableRow,
} from '@/components/molecules/coin-table';

/** `habit_coins` of `GET /wallet` (flow 19), one row per frequency. */
const habitCoins: CoinTableRow[] = [
  { id: 'daily', label: 'Daily', coins: { minimum: 2, partial: 4, target: 6, failed: -4 } },
  { id: 'weekly', label: 'Weekly', coins: { minimum: 6, partial: 12, target: 18, failed: -12 } },
  {
    id: 'biweekly',
    label: 'Biweekly',
    coins: { minimum: 12, partial: 24, target: 36, failed: -24 },
  },
  { id: 'monthly', label: 'Monthly', coins: { minimum: 24, partial: 48, target: 72, failed: -48 } },
  {
    id: 'quarterly',
    label: 'Quarterly',
    coins: { minimum: 72, partial: 144, target: 216, failed: -144 },
  },
];

const labels: CoinTableLabels = {
  amount: (coins) => (coins < 0 ? `${-coins} coins taken` : `${coins} coins earned`),
  frequency: 'Frequency',
  minimum: 'Minimum',
  partial: 'Partial',
  target: 'Target',
  failed: 'Failed',
};

const labelsEs: CoinTableLabels = {
  amount: (coins) => (coins < 0 ? `${-coins} monedas descontadas` : `${coins} monedas ganadas`),
  frequency: 'Frecuencia',
  minimum: 'Mínimo',
  partial: 'Parcial',
  target: 'Meta',
  failed: 'Fallido',
};

/** A card, like the "How to earn" section of the shop; the table sits on its `surface`. */
const decorators: Meta['decorators'] = [
  (Story) => (
    <Card padding="sm" className="w-fit max-w-full">
      <Story />
    </Card>
  ),
];

/** A phone-wide column, narrower than the table, so the table scrolls inside its region. */
const phone: Meta['decorators'] = [
  (Story) => (
    <div className="w-64 max-w-full">
      <Story />
    </div>
  ),
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/CoinTable',
  component: CoinTable,
  tags: ['beta'],
  args: { caption: 'Coins by frequency and result', labels, rows: habitCoins },
  argTypes: { labels: { control: false }, rows: { control: false } },
  decorators,
} satisfies Meta<typeof CoinTable>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Daily: Story = {
  tags: ['!dev'],
  args: { rows: habitCoins.slice(0, 1) },
};

export const Spanish: Story = {
  tags: ['!dev'],
  args: { caption: 'Monedas por frecuencia y resultado', labels: labelsEs, locale: 'es-CO' },
};

export const Narrow: Story = { tags: ['!dev'], decorators: phone };

export const Focus: Story = {
  tags: ['!dev'],
  decorators: phone,
  parameters: { pseudo: { focusVisible: ['[role="region"]'] } },
};
