import type { Meta, StoryObj } from '@storybook/react-vite';
import { CoinCounter } from '@/components/molecules/coin-counter';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/CoinCounter',
  component: CoinCounter,
  tags: ['beta'],
  args: { balance: 120, label: '120 coins', locale: 'en-US' },
  argTypes: { onGainEnd: { control: false } },
  decorators: [
    // Room above the pill for the "+N" that rises over it, and the same below, so it stays centred.
    (Story) => (
      <div className="py-6">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CoinCounter>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Thousands: Story = {
  tags: ['!dev'],
  args: { balance: 1250, label: '1,250 coins' },
};
export const Spanish: Story = {
  tags: ['!dev'],
  args: { balance: 1250, label: '1.250 monedas', locale: 'es-CO' },
};
export const Empty: Story = {
  tags: ['!dev'],
  args: { balance: 0, label: '0 coins' },
};
export const Earning: Story = {
  tags: ['!dev'],
  args: { balance: 130, gain: 10, label: '130 coins' },
};
export const MilestoneGain: Story = {
  tags: ['!dev'],
  args: { balance: 1250, gain: 100, label: '1,250 coins' },
};
