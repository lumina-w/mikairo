import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Briefcase, Compass } from 'lucide-react';
import { ObjectiveCard } from '@/components/organisms/objective-card';

// A drawn picture, so the stories need no file and no network.
const picture = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="skyblue"/><circle cx="12" cy="2.5" r="1.2" fill="white"/><path d="M0 9 5 4 8 7 11 3 16 9Z" fill="seagreen"/></svg>',
)}`;

// A high priority is drawn on a board of two columns, the others in one of its cells.
const inBoard: Decorator = (Story, { args }) =>
  args.priority === 'high' ? (
    <div className="@container w-full">
      <div className="grid gap-4 @tablet:grid-cols-2">
        <Story />
      </div>
    </div>
  ) : (
    <div className="@container w-full max-w-md">
      <Story />
    </div>
  );

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/ObjectiveCard',
  component: ObjectiveCard,
  tags: ['beta'],
  args: {
    area: { name: 'Leisure', color: 'orange', icon: Compass },
    title: 'Travel to the coast',
    link: <a href="#objective">Travel to the coast</a>,
    image: picture,
    figure: '$600,000 of $2,400,000',
    progress: 25,
    expected: 20,
    progressText: '25%, expected 20%',
    statusLabel: 'Active',
  },
  argTypes: { area: { control: false }, link: { control: false } },
  decorators: [inBoard],
} satisfies Meta<typeof ObjectiveCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithoutImage: Story = {
  tags: ['!dev'],
  args: {
    area: { name: 'Work', color: 'indigo', icon: Briefcase },
    title: 'Reach 50,000 followers',
    image: undefined,
    figure: '12,400 of 50,000 followers',
  },
};

export const High: Story = {
  tags: ['!dev'],
  args: { priority: 'high' },
};

export const Low: Story = {
  tags: ['!dev'],
  args: { priority: 'low' },
};

export const Behind: Story = {
  tags: ['!dev'],
  args: { progress: 10, expected: 40, progressText: '10%, expected 40%' },
};

export const Achieved: Story = {
  tags: ['!dev'],
  args: {
    status: 'achieved',
    statusLabel: 'Achieved',
    figure: '$2,400,000 of $2,400,000',
    progress: 100,
    expected: 80,
    progressText: '100%',
  },
};

export const Dropped: Story = {
  tags: ['!dev'],
  args: { status: 'dropped', statusLabel: 'Dropped', progressText: '25%' },
};
