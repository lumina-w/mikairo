import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { MiniTimer } from '@/components/organisms/mini-timer';

// A typed decorator: an inline one would make Storybook infer the union props as never. The
// floating card takes the width of a phone; the header pill keeps its own width, centred.
const frame: Decorator = (Story, { args }) => (
  <div
    className={
      args.layout === 'header' ? 'flex w-full max-w-90 justify-center p-2' : 'w-full max-w-90 p-2'
    }
  >
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/MiniTimer',
  component: MiniTimer,
  tags: ['beta'],
  args: {
    href: '#session',
    habit: 'Read',
    phase: 'focus',
    phaseLabel: 'Focus · cycle 2 of 4',
    time: 1085,
    timeLabel: '18 minutes 5 seconds left',
    rounding: 'ceil',
    locale: 'en',
    pauseLabel: 'Pause',
    resumeLabel: 'Resume',
    onPause: () => undefined,
    onResume: () => undefined,
  },
  decorators: [frame],
} satisfies Meta<typeof MiniTimer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Break: Story = {
  tags: ['!dev'],
  args: {
    phase: 'break',
    phaseLabel: 'Break · cycle 2 of 4',
    time: 240,
    timeLabel: '4 minutes left',
  },
};
export const Paused: Story = { tags: ['!dev'], args: { paused: true, phaseLabel: 'Paused' } };
export const Stopwatch: Story = {
  tags: ['!dev'],
  args: {
    phaseLabel: 'Stopwatch',
    time: 725,
    timeLabel: '12 minutes 5 seconds',
    rounding: 'floor',
  },
};
export const Header: Story = { tags: ['!dev'], args: { layout: 'header', phaseLabel: 'Focus' } };
export const HeaderPaused: Story = {
  tags: ['!dev'],
  args: { layout: 'header', paused: true, phaseLabel: 'Paused' },
};
export const LongHabit: Story = {
  tags: ['!dev'],
  args: { habit: 'Read the chapter of the history book for the exam' },
};
