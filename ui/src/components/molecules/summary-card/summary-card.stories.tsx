import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Clock, Flag, Sparkles, TrendingUp } from 'lucide-react';
import { SummaryCard } from '@/components/molecules/summary-card';

// A typed decorator: an inline one would make Storybook infer the union props as never.
const column: Decorator = (Story) => (
  <div className="w-full max-w-md">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/SummaryCard',
  component: SummaryCard,
  tags: ['beta'],
  args: {
    icon: TrendingUp,
    title: 'Your level',
    value: 'Beginner',
    detail: 'Start with one habit',
    action: { label: 'Change level', ariaLabel: 'Change level: your level', href: '#level' },
  },
  argTypes: { icon: { control: false }, action: { control: false } },
  decorators: [column],
} satisfies Meta<typeof SummaryCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ValueOnly: Story = {
  tags: ['!dev'],
  args: {
    icon: Clock,
    title: 'Your daily time',
    value: '30 minutes',
    detail: undefined,
    action: undefined,
  },
};
export const WithButton: Story = {
  tags: ['!dev'],
  args: {
    icon: Sparkles,
    title: 'What helps you',
    value: 'Reminders and streaks',
    detail: undefined,
    action: { label: 'Change', ariaLabel: 'Change: what helps you', onClick: () => {} },
  },
};
export const Sunken: Story = {
  tags: ['!dev'],
  args: {
    icon: Flag,
    title: 'Where you start',
    value: 'Health',
    detail: 'Sleep and movement',
    action: undefined,
    tone: 'sunken',
  },
};
export const Loading: Story = { tags: ['!dev'], args: { loading: true } };
export const LinkHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['a'] } },
};
export const LinkFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['a'] } },
};
