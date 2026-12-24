import type { Meta, StoryObj } from '@storybook/react-vite';
import {
  WeekStartPreview,
  type WeekStartPreviewWeek,
} from '@/components/molecules/week-start-preview';

const transition: WeekStartPreviewWeek = {
  label: 'Transition week',
  range: 'Monday 14 to Friday 18 December',
  length: '5 days',
  days: [
    { letter: 'M' },
    { letter: 'T' },
    { letter: 'W', today: true },
    { letter: 'T' },
    { letter: 'F' },
  ],
};

const firstWeek: WeekStartPreviewWeek = {
  label: 'First new week',
  range: 'Saturday 19 to Friday 25 December',
  length: '7 days',
  days: ['S', 'S', 'M', 'T', 'W', 'T', 'F'].map((letter) => ({ letter })),
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/WeekStartPreview',
  component: WeekStartPreview,
  tags: ['beta'],
  args: {
    transition,
    firstWeek,
    note: 'Weeks that already ended keep their results, coins and reports.',
  },
  argTypes: { transition: { control: false }, firstWeek: { control: false } },
  decorators: [
    (Story) => (
      <div className="w-full max-w-90">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof WeekStartPreview>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const OneDayTransition: Story = {
  tags: ['!dev'],
  args: {
    transition: {
      label: 'Transition week',
      range: 'Monday 14 December',
      length: '1 day',
      days: [{ letter: 'M', today: true }],
    },
    firstWeek: {
      label: 'First new week',
      range: 'Tuesday 15 to Monday 21 December',
      length: '7 days',
      days: ['T', 'W', 'T', 'F', 'S', 'S', 'M'].map((letter) => ({ letter })),
    },
  },
};
export const StartsToday: Story = {
  tags: ['!dev'],
  args: {
    transition: {
      label: 'Transition week',
      range: 'Monday 14 to Friday 18 December',
      length: '5 days, ended yesterday',
      days: ['M', 'T', 'W', 'T', 'F'].map((letter) => ({ letter })),
    },
    firstWeek: {
      label: 'First new week',
      range: 'Saturday 19 to Friday 25 December',
      length: '7 days, from today',
      days: [
        { letter: 'S', today: true },
        ...['S', 'M', 'T', 'W', 'T', 'F'].map((letter) => ({ letter })),
      ],
    },
  },
};
export const WithoutNote: Story = { tags: ['!dev'], args: { note: undefined } };
