import type { Meta, StoryObj } from '@storybook/react-vite';
import { FocusTimer } from '@/components/organisms/focus-timer';
import { DesktopFrame } from '@/foundations/desktop-frame';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/FocusTimer',
  component: FocusTimer,
  tags: ['beta'],
  args: {
    phase: 'focus',
    phaseLabel: 'Focus',
    phaseLength: 1500,
    remaining: 1085,
    remainingLabel: '18 minutes 5 seconds left',
    cycles: 4,
    cyclesCompleted: 1,
    cycleLabel: 'Cycle 2 of 4',
    locale: 'en-US',
    pauseLabel: 'Pause',
    resumeLabel: 'Resume',
    pausedLabel: 'Paused',
    finishLabel: 'Finish',
    skipBreakLabel: 'Skip break',
    // Storybook pages use Space to scroll; the docs page turns the shortcut off.
    spaceShortcut: false,
    onPause: () => undefined,
    onResume: () => undefined,
    onFinish: () => undefined,
    onSkipBreak: () => undefined,
  },
} satisfies Meta<typeof FocusTimer>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Break: Story = {
  tags: ['!dev'],
  args: {
    phase: 'break',
    phaseLabel: 'Break',
    phaseLength: 300,
    remaining: 192,
    remainingLabel: '3 minutes 12 seconds left',
  },
};

export const FocusEnding: Story = {
  tags: ['!dev'],
  args: {
    remaining: 95,
    remainingLabel: '1 minute 35 seconds left',
    cyclesCompleted: 3,
    cycleLabel: 'Cycle 4 of 4',
  },
};

export const Paused: Story = { tags: ['!dev'], args: { paused: true } };

export const PausedBreak: Story = {
  tags: ['!dev'],
  args: { ...Break.args, paused: true },
};

export const Medium: Story = { tags: ['!dev'], args: { size: 'md' } };

export const MediumBreak: Story = { tags: ['!dev'], args: { ...Break.args, size: 'md' } };

// The desktop session size: drawn on the 1280 px desktop screen, centred on it.
export const ExtraLarge: Story = {
  tags: ['!dev'],
  args: { size: 'xl' },
  decorators: [
    (Story) => (
      <DesktopFrame>
        <div className="grid h-full place-items-center">
          <Story />
        </div>
      </DesktopFrame>
    ),
  ],
};

export const FinishHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['[data-part="finish"]'] } },
};

export const MainFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['[data-part="main"]'] } },
};
