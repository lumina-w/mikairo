import type { Meta, StoryObj } from '@storybook/react-vite';
import { StepProgress } from '@/components/molecules/step-progress';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/StepProgress',
  component: StepProgress,
  tags: ['beta'],
  args: { name: 'Goal steps', label: 'Step 2 of 5: Goal', step: 2, total: 5 },
  argTypes: { back: { control: false } },
  decorators: [
    (Story) => (
      <div className="w-full max-w-(--mk-size-dialog-sm)">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof StepProgress>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const FirstStep: Story = {
  tags: ['!dev'],
  args: { label: 'Step 1 of 5: Period', step: 1 },
};
export const LastStep: Story = {
  tags: ['!dev'],
  args: { label: 'Step 5 of 5: Metrics', step: 5 },
};
export const WithBack: Story = {
  tags: ['!dev'],
  args: { back: { label: 'Back', onBack: () => undefined } },
};
export const WithParts: Story = {
  tags: ['!dev'],
  args: { subStep: { current: 2, total: 3, label: 'Part 2 of 3' } },
};
