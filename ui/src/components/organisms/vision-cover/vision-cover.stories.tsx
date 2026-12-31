import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Pencil, Plus } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { VisionCover } from '@/components/organisms/vision-cover';

// A drawn picture, so the stories need no file and no network.
const picture = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 9"><rect width="24" height="9" fill="lightsalmon"/><circle cx="18" cy="3" r="1.4" fill="white"/><path d="M0 9 7 3 12 7 17 4 24 9Z" fill="slateblue"/></svg>',
)}`;

const inPage: Decorator = (Story) => (
  <div className="@container w-full">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/VisionCover',
  component: VisionCover,
  tags: ['beta'],
  args: {
    title: 'My vision for 2027',
    phrase: 'A year to build with calm',
    image: picture,
    detail: '280 days left',
    progress: 25,
    progressLabel: 'Progress of the year',
    progressText: '25% of the year achieved',
  },
  argTypes: { actions: { control: false } },
  decorators: [inPage],
} satisfies Meta<typeof VisionCover>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithoutImage: Story = {
  tags: ['!dev'],
  args: { image: undefined },
};

export const WithDescription: Story = {
  tags: ['!dev'],
  args: { description: 'Less hurry, more time with my people and one thing at a time.' },
};

export const WithActions: Story = {
  tags: ['!dev'],
  args: {
    actions: (
      <div className="flex flex-wrap justify-end gap-2">
        <Button icon={Pencil} variant="secondary">
          Edit cover
        </Button>
        <Button icon={Plus}>Add objective</Button>
      </div>
    ),
  },
};

export const Started: Story = {
  tags: ['!dev'],
  args: {
    phrase: undefined,
    image: undefined,
    detail: '365 days left',
    progress: 0,
    progressText: '0% of the year achieved',
  },
};

export const Overlay: Story = {
  tags: ['!dev'],
  args: {
    layout: 'overlay',
    title: 'Why it matters',
    phrase: 'To play with my friends again',
    detail: '$600,000 of $2,400,000, by December',
    progressLabel: 'Progress of Buy a guitar',
    progressText: '25%, expected 20%',
  },
};

export const Split: Story = {
  tags: ['!dev'],
  args: {
    layout: 'split',
    title: 'Buy a guitar',
    phrase: 'To play with my friends again',
    detail: '$600,000 of $2,400,000, by December',
    progressLabel: 'Progress of Buy a guitar',
    progressText: '25%, expected 20%',
  },
};
