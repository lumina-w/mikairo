import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Briefcase, Compass, Move } from 'lucide-react';
import { IconButton } from '@/components/atoms/icon-button';
import { ObjectiveCard } from '@/components/organisms/objective-card';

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
    next: 'Next: $1,200,000, by June 30',
    statusLabel: 'Active',
    deadline: 'By December',
  },
  argTypes: { area: { control: false }, link: { control: false }, action: { control: false } },
  decorators: [inColumn],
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

export const HighPriority: Story = {
  tags: ['!dev'],
  args: { priorityLabel: 'High priority' },
};

export const LongTitle: Story = {
  tags: ['!dev'],
  args: {
    title: 'Travel along the whole coast with my family, stopping in every town with a lighthouse',
    link: (
      <a href="#objective">
        Travel along the whole coast with my family, stopping in every town with a lighthouse
      </a>
    ),
  },
};

export const FewWords: Story = {
  tags: ['!dev'],
  args: { figure: undefined, next: undefined, deadline: undefined },
};

export const Behind: Story = {
  tags: ['!dev'],
  args: { behind: true, progress: 10, expected: 40, progressText: '10%, expected 40%' },
};

export const Planned: Story = {
  tags: ['!dev'],
  args: {
    status: 'planned',
    statusLabel: 'To start',
    figure: 'Target: $2,400,000',
    progress: 0,
    progressText: 'Not started',
  },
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

export const WithAction: Story = {
  tags: ['!dev'],
  args: {
    action: <IconButton icon={Move} variant="ghost" aria-label="Move Travel to the coast" />,
  },
};
