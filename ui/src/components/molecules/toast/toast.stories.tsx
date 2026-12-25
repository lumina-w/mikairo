import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Toast, type ToastProps } from '@/components/molecules/toast';

/** Shows the toast again once it leaves, so the preview loops through enter, dwell and exit. */
const loop: Decorator = (Story, context) => {
  const [round, setRound] = useState(0);
  const { onDismiss } = context.args as Partial<ToastProps>;
  return (
    <div className="flex min-h-16 items-center">
      <Story
        key={round}
        args={{
          ...context.args,
          onDismiss: () => {
            onDismiss?.();
            setRound((value) => value + 1);
          },
        }}
      />
    </div>
  );
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/Toast',
  component: Toast,
  tags: ['beta'],
  args: { children: 'Habit saved' },
  decorators: [loop],
} satisfies Meta<typeof Toast>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const InfoTone: Story = {
  tags: ['!dev'],
  args: { tone: 'info', children: 'Your calendar is syncing' },
};
export const WithUndo: Story = {
  tags: ['!dev'],
  args: {
    children: 'Habit archived',
    undoLabel: 'Undo',
    onUndo: () => undefined,
    dismissLabel: 'Close',
  },
};
export const WithClose: Story = {
  tags: ['!dev'],
  args: { tone: 'info', children: 'Your calendar is syncing', dismissLabel: 'Close' },
};
export const Wrapping: Story = {
  tags: ['!dev'],
  args: {
    tone: 'info',
    children: 'Your weekly report is ready. Open Reports to see planned against done.',
  },
};
export const UndoHover: Story = {
  ...WithUndo,
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button:not([aria-label])'] } },
};
export const UndoFocus: Story = {
  ...WithUndo,
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button:not([aria-label])'] } },
};
