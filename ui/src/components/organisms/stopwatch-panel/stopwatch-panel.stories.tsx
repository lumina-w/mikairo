import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { StopwatchPanel } from '@/components/organisms/stopwatch-panel';

const narrow: Decorator = (Story) => (
  <div className="w-full max-w-80">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/StopwatchPanel',
  component: StopwatchPanel,
  tags: ['beta'],
  args: {
    habit: 'Read',
    category: { color: 'teal', path: 'Mind · Learning · Books' },
    status: 'running',
    elapsed: 725,
    elapsedLabel: '12 minutes 5 seconds',
    locale: 'en-US',
    progress: { label: 'Read today', value: 20, max: 30, valueText: '20 of 30 minutes' },
    startLabel: 'Start',
    pauseLabel: 'Pause',
    resumeLabel: 'Resume',
    stopLabel: 'Stop',
    discardLabel: 'Discard',
    pausedLabel: 'Paused',
    onStart: () => undefined,
    onPause: () => undefined,
    onResume: () => undefined,
    onStop: () => undefined,
    onDiscard: () => undefined,
  },
  argTypes: { category: { control: false }, progress: { control: false } },
  decorators: [narrow],
} satisfies Meta<typeof StopwatchPanel>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Idle: Story = {
  tags: ['!dev'],
  args: { status: 'idle', elapsed: 0, elapsedLabel: '0 seconds' },
};
export const Paused: Story = { tags: ['!dev'], args: { status: 'paused' } };
export const StartDisabled: Story = {
  tags: ['!dev'],
  args: {
    status: 'idle',
    elapsed: 0,
    elapsedLabel: '0 seconds',
    startDisabled: true,
    startDisabledReason: 'Another stopwatch is running',
  },
};
export const WithoutProgress: Story = { tags: ['!dev'], args: { progress: undefined } };
export const LongRun: Story = {
  tags: ['!dev'],
  args: {
    habit: 'Practise the guitar scales of the new song',
    elapsed: 5025,
    elapsedLabel: '1 hour 23 minutes 45 seconds',
  },
};
