import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { CalendarDays, Clock, Globe, RefreshCw, ShoppingBag, User } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { CategoryDot } from '@/components/atoms/category-dot';
import { CoinAmount } from '@/components/atoms/coin-amount';
import { ListRow } from '@/components/molecules/list-row';

// A plain Decorator: inferred from ListRow, its args would be the intersection of every row kind,
// which is never.
const inCard: Decorator = (Story) => (
  <div className="w-full max-w-100 rounded-card border border-border bg-surface">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/ListRow',
  component: ListRow,
  tags: ['beta'],
  args: {
    title: 'Time zone',
    description: 'Your days and reminders follow it',
    icon: Clock,
    value: 'Bogotá (GMT-5)',
  },
  argTypes: {
    icon: { control: false },
    leading: { control: false },
    trailing: { control: false },
  },
  decorators: [inCard],
} satisfies Meta<typeof ListRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ValueOnly: Story = {
  tags: ['!dev'],
  args: { title: 'Last sync', description: undefined, icon: undefined, value: 'Today, 9:38' },
};
export const ChevronLink: Story = {
  tags: ['!dev'],
  args: {
    control: 'chevron',
    href: '#language',
    title: 'Language',
    description: undefined,
    icon: Globe,
    value: 'Español',
  },
};
export const ChevronButton: Story = {
  tags: ['!dev'],
  args: {
    control: 'chevron',
    onClick: () => undefined,
    title: 'Valentina Ramírez',
    description: 'valentina@example.com',
    icon: User,
    value: undefined,
  },
};
export const External: Story = {
  tags: ['!dev'],
  args: {
    control: 'external',
    href: 'https://calendar.google.com',
    externalLabel: '(opens in a new tab)',
    title: 'Open Google Calendar',
    description: 'See your blocks where you plan them',
    icon: CalendarDays,
    value: undefined,
  },
};
export const ExternalPlain: Story = {
  tags: ['!dev'],
  args: {
    control: 'external',
    href: 'https://example.com/privacy',
    externalLabel: '(opens in a new tab)',
    title: 'Privacy policy',
    description: undefined,
    icon: undefined,
    value: undefined,
  },
};
export const SwitchOn: Story = {
  tags: ['!dev'],
  args: {
    control: 'switch',
    defaultChecked: true,
    title: 'Water',
    description: '10:00 and 15:00',
    icon: undefined,
    value: undefined,
  },
};
export const SwitchOff: Story = {
  tags: ['!dev'],
  args: {
    control: 'switch',
    title: 'Reading',
    description: '21:30',
    icon: undefined,
    value: undefined,
  },
};
export const CheckboxOn: Story = {
  tags: ['!dev'],
  args: {
    control: 'checkbox',
    defaultChecked: true,
    leading: <CategoryDot color="blue" />,
    title: 'Personal',
    description: '5 events this week',
    icon: undefined,
    value: undefined,
  },
};
export const CheckboxOff: Story = {
  tags: ['!dev'],
  args: {
    control: 'checkbox',
    leading: <CategoryDot color="slate" />,
    title: 'Holidays in Colombia',
    description: undefined,
    icon: undefined,
    value: undefined,
  },
};
export const WithButton: Story = {
  tags: ['!dev'],
  args: {
    control: 'button',
    action: (
      <Button variant="secondary" size="sm" icon={RefreshCw}>
        Sync
      </Button>
    ),
    title: 'Sync now',
    description: 'Brings new blocks and time changes',
    icon: undefined,
    value: undefined,
  },
};
export const WithButtonIcon: Story = {
  tags: ['!dev'],
  args: {
    control: 'button',
    action: (
      <Button variant="ghost" size="sm">
        Change
      </Button>
    ),
    title: 'Password',
    description: undefined,
    icon: User,
    value: undefined,
  },
};
export const Trailing: Story = {
  tags: ['!dev'],
  args: {
    title: 'Habit target met',
    description: 'Reading, yesterday',
    icon: undefined,
    value: undefined,
    trailing: <CoinAmount amount={6} label="6 coins earned" />,
  },
};
export const TrailingSpend: Story = {
  tags: ['!dev'],
  args: {
    title: 'Streak freeze bought',
    description: 'Today, 9:38',
    icon: undefined,
    value: undefined,
    trailing: <CoinAmount amount={-100} label="100 coins spent" />,
  },
};
export const TrailingChevron: Story = {
  tags: ['!dev'],
  args: {
    control: 'chevron',
    href: '#activity',
    title: 'Goal approved',
    description: 'Read 12 books, December',
    icon: undefined,
    value: undefined,
    trailing: <CoinAmount amount={40} label="40 coins earned" />,
  },
};
export const ButtonWithTrailing: Story = {
  tags: ['!dev'],
  args: {
    control: 'button',
    action: (
      <Button variant="secondary" size="sm" icon={ShoppingBag}>
        Repurchase
      </Button>
    ),
    title: 'Monthly goals',
    description: 'Locked since 1 December',
    icon: undefined,
    value: undefined,
    trailing: <CoinAmount amount={-120} label="Costs 120 coins" />,
  },
};
export const WithProgress: Story = {
  tags: ['!dev'],
  args: {
    title: 'Publish three videos a month',
    description: 'First quarter',
    icon: undefined,
    value: '40 %',
    progress: { value: 40, max: 100, pace: 55, valueText: '40 %, 55 % expected by today' },
  },
};
export const ProgressBehind: Story = {
  tags: ['!dev'],
  args: {
    title: 'Publish three videos a month',
    description: 'First quarter',
    icon: undefined,
    value: '20 %',
    progress: {
      value: 20,
      max: 100,
      pace: 55,
      tone: 'warning',
      valueText: '20 %, behind the 55 % expected by today',
    },
  },
};
export const ProgressReached: Story = {
  tags: ['!dev'],
  args: {
    title: 'Publish three videos a month',
    description: 'First quarter',
    icon: undefined,
    value: '100 %',
    progress: { value: 100, max: 100, tone: 'success', valueText: '100 %, reached' },
  },
};
export const ProgressClosed: Story = {
  tags: ['!dev'],
  args: {
    title: 'Publish three videos a month',
    description: 'First quarter',
    icon: undefined,
    value: '70 %',
    progress: { value: 70, max: 100, disabled: true, valueText: '70 %, closed' },
  },
};
export const Wrapping: Story = {
  tags: ['!dev'],
  args: {
    control: 'chevron',
    href: '#notifications',
    title: 'Notifications and focus sessions on this device',
    description: 'Allowed for reminders, milestones and the end of each focus block',
    icon: Clock,
    value: 'Allowed',
  },
};
export const Group: Story = {
  tags: ['!dev'],
  render: () => (
    <ul className="m-0 p-0">
      <ListRow
        as="li"
        divider
        control="chevron"
        href="#language"
        icon={Globe}
        title="Language"
        value="Español"
      />
      <ListRow
        as="li"
        divider
        control="chevron"
        href="#zone"
        icon={Clock}
        title="Time zone"
        value="Bogotá (GMT-5)"
      />
      <ListRow as="li" divider control="switch" defaultChecked title="Reminders" />
    </ul>
  ),
};
export const Hover: Story = {
  ...ChevronLink,
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['a'] } },
};
export const Focus: Story = {
  ...ChevronLink,
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['a'] } },
};

export const OpensDetail: Story = {
  tags: ['!dev'],
  args: {
    control: 'button',
    action: (
      <Button variant="secondary" size="sm" icon={RefreshCw}>
        Sync
      </Button>
    ),
    title: 'Google Calendar',
    description: 'Synced 3 min ago',
    icon: undefined,
    value: undefined,
    onTitleClick: () => undefined,
    titleHint: 'See the detail',
  },
};
