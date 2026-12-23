import type { Meta, StoryObj } from '@storybook/react-vite';
import { BarChart3, Calendar, Coins, Target, Timer, Trophy } from 'lucide-react';
import { FeatureList, type FeatureListItem } from '@/components/molecules/feature-list';

/** The three value points of connecting the calendar (flow 12). */
const calendarPoints: FeatureListItem[] = [
  {
    icon: Calendar,
    tone: 'info',
    title: 'Link habits to blocks',
    description: 'For example, Deep work from Monday to Friday, 8:00 to 12:00.',
  },
  {
    icon: Timer,
    tone: 'streak',
    title: 'Time it with focus sessions',
    description: 'Pomodoro-style focus that adds minutes to the habit of the block.',
  },
  {
    icon: BarChart3,
    title: 'Planned against logged',
    description: 'The dashboard compares the hours of your calendar with the ones you did.',
  },
];

const allTones: FeatureListItem[] = [
  { icon: BarChart3, tone: 'action', title: 'Action', description: 'The default tile.' },
  { icon: Calendar, tone: 'info', title: 'Info', description: 'Calendar and planning.' },
  { icon: Timer, tone: 'streak', title: 'Streak', description: 'Focus and streaks.' },
  { icon: Target, tone: 'success', title: 'Success', description: 'Goals and results.' },
  { icon: Coins, tone: 'reward', title: 'Reward', description: 'Coins and the shop.' },
];

/** A phone-wide column, like the onboarding step. */
const decorators: Meta['decorators'] = [
  (Story) => (
    <div className="w-full max-w-120">
      <Story />
    </div>
  ),
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/FeatureList',
  component: FeatureList,
  tags: ['beta'],
  args: {
    'aria-label': 'What connecting your calendar gives you',
    items: calendarPoints,
  },
  argTypes: { items: { control: false } },
  decorators,
} satisfies Meta<typeof FeatureList>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Compact: Story = { tags: ['!dev'], args: { density: 'compact' } };

export const Tones: Story = {
  tags: ['!dev'],
  args: { 'aria-label': 'Tile tones', items: allTones },
};

export const SingleTone: Story = {
  tags: ['!dev'],
  args: {
    'aria-label': 'What a goal gives you',
    items: [
      {
        icon: Target,
        title: 'One clear target',
        description: 'Say what done looks like and by when.',
      },
      {
        icon: BarChart3,
        title: 'Progress you can see',
        description: 'Each habit you link moves the goal forward.',
      },
      {
        icon: Trophy,
        title: 'A close you can celebrate',
        description: 'Close the goal and keep what you learned.',
      },
    ],
  },
};

export const Wrapping: Story = {
  tags: ['!dev'],
  args: {
    items: [
      {
        icon: Calendar,
        tone: 'info',
        title: 'Link each habit to the blocks of your calendar, even the recurring ones',
        description:
          'Choose a series of events, such as Deep work from Monday to Friday, and every block of it counts for the habit without logging it by hand.',
      },
    ],
  },
};
