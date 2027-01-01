import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Briefcase, Pencil } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { MainObjectiveCard } from '@/components/organisms/main-objective-card';

// A drawn picture, so the stories need no file and no network.
const picture = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="skyblue"/><circle cx="12" cy="2.5" r="1.2" fill="white"/><path d="M0 9 5 4 8 7 11 3 16 9Z" fill="seagreen"/></svg>',
)}`;

const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-sm">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/MainObjectiveCard',
  component: MainObjectiveCard,
  tags: ['beta'],
  args: {
    area: { name: 'Work', color: 'indigo', icon: Briefcase },
    badge: 'Main objective',
    title: 'Sell every week',
    description: 'I want the shop to pay its own rent before the summer starts.',
    yearObjective: 'For: Open my own shop',
    link: <a href="#objective">Sell every week</a>,
    image: picture,
    progress: 42,
    progressText: '42%',
    expectedText: '50% expected today',
    monthsLabel: 'Progress by month',
    months: [
      { key: '2027-01', label: 'Jan', value: 80, valueText: '80%' },
      { key: '2027-02', label: 'Feb', value: 30, valueText: '30%' },
      { key: '2027-03', label: 'Mar', value: null, valueText: 'To come' },
    ],
  },
  argTypes: { area: { control: false }, link: { control: false }, action: { control: false } },
  decorators: [inColumn],
} satisfies Meta<typeof MainObjectiveCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithoutImage: Story = { tags: ['!dev'], args: { image: undefined } };

export const WithAction: Story = {
  tags: ['!dev'],
  args: {
    action: (
      <Button type="button" variant="secondary" size="sm" icon={Pencil}>
        Record
      </Button>
    ),
  },
};

export const LongTexts: Story = {
  tags: ['!dev'],
  args: {
    title: 'Sell every week in the shop, the market and the website without missing a single order',
    description:
      'I want the shop to pay its own rent before the summer starts, and to be able to hire someone who helps me with the orders, the market on Sundays and the accounts.',
  },
};

export const FewWords: Story = {
  tags: ['!dev'],
  args: { description: undefined, yearObjective: undefined },
};

export const ToStart: Story = {
  tags: ['!dev'],
  args: {
    progress: 0,
    progressText: '0%',
    expectedText: undefined,
    notices: [{ label: 'Starts January 1', tone: 'neutral' }],
    months: [
      { key: '2027-01', label: 'Jan', value: null, valueText: 'To come' },
      { key: '2027-02', label: 'Feb', value: null, valueText: 'To come' },
      { key: '2027-03', label: 'Mar', value: null, valueText: 'To come' },
    ],
  },
};

export const Behind: Story = {
  tags: ['!dev'],
  args: {
    progress: 12,
    progressText: '12%',
    notices: [
      { label: 'Behind', tone: 'warning' },
      { label: '2 late tasks', tone: 'warning' },
    ],
  },
};

export const Reached: Story = {
  tags: ['!dev'],
  args: {
    reached: true,
    progress: 100,
    progressText: '100%',
    expectedText: undefined,
    notices: [{ label: 'Achieved', tone: 'success' }],
    months: [
      { key: '2027-01', label: 'Jan', value: 100, valueText: '100%' },
      { key: '2027-02', label: 'Feb', value: null, valueText: 'No objective' },
      { key: '2027-03', label: 'Mar', value: 100, valueText: '100%' },
    ],
  },
};
