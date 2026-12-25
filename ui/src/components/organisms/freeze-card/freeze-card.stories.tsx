import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import {
  FreezeCard,
  type FreezeCardDay,
  type FreezeCardLabels,
} from '@/components/organisms/freeze-card';

const labels: FreezeCardLabels = {
  title: 'Streak freezes',
  description: 'A freeze protects a failed day of a daily habit, up to 48 hours after it closes.',
  held: '2 of 3 held',
  price: 'Costs 100 coins',
  buy: 'Buy',
  days: 'Days you can protect',
  daysEmpty: 'No failed day to protect right now.',
  protect: 'Protect',
};

const days: FreezeCardDay[] = [
  {
    id: 'reading-21',
    title: 'Reading',
    description: 'Monday 21 · until Wednesday 23, 9:00',
    onProtect: () => undefined,
  },
  {
    id: 'water-22',
    title: 'Water',
    description: 'Tuesday 22 · until Thursday 24, 9:00',
    onProtect: () => undefined,
  },
];

/** The width of the shop column on a phone or a tablet. */
const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-120">
    <Story />
  </div>
);

/** A phone-wide column, where the price and the Buy button wrap under the slots. */
const narrow: Decorator = (Story) => (
  <div className="mx-auto w-full max-w-80">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/FreezeCard',
  component: FreezeCard,
  tags: ['beta'],
  args: { held: 2, price: 100, labels, days, onBuy: () => undefined, locale: 'en' },
  argTypes: { labels: { control: false }, days: { control: false }, onBuy: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof FreezeCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const NoDays: Story = { tags: ['!dev'], args: { days: [] } };

export const NoDaysNoMessage: Story = {
  tags: ['!dev'],
  args: { days: [], labels: { ...labels, daysEmpty: undefined } },
};

export const NotEnoughCoins: Story = {
  tags: ['!dev'],
  args: { buyDisabledReason: 'Not enough coins: you have 40 of 100' },
};

export const MaxHeld: Story = {
  tags: ['!dev'],
  args: {
    held: 3,
    labels: { ...labels, held: '3 of 3 held' },
    buyDisabledReason: 'You already hold the most freezes',
  },
};

export const Offline: Story = {
  tags: ['!dev'],
  args: {
    buyDisabledReason: 'Needs a connection',
    days: days.map((day) => ({ ...day, disabledReason: 'Needs a connection' })),
  },
};

export const NoneHeld: Story = {
  tags: ['!dev'],
  args: {
    held: 0,
    labels: { ...labels, held: '0 of 3 held' },
    days: days.map((day) => ({ ...day, disabledReason: 'Buy a freeze first' })),
  },
};

export const Buying: Story = {
  tags: ['!dev'],
  args: { buyLoadingReason: 'Buying a freeze' },
};

export const Protecting: Story = {
  tags: ['!dev'],
  args: {
    days: [
      { ...(days[0] as FreezeCardDay), loadingReason: 'Protecting the day' },
      ...days.slice(1),
    ],
  },
};

export const BuyFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['[data-part="buy"] button'] } },
};

export const Narrow: Story = { tags: ['!dev'], decorators: [narrow] };
