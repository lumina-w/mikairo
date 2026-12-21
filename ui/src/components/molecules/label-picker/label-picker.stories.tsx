import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { LabelPicker } from '@/components/molecules/label-picker';

// A typed decorator: an inline one would make Storybook infer the union props as never.
const column: Decorator = (Story) => (
  <div className="w-full max-w-90">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/LabelPicker',
  component: LabelPicker,
  tags: ['beta'],
  args: {
    addLabel: 'Add',
    addingReason: 'Adding the label',
    cancelLabel: 'Cancel',
    createLabel: 'New label',
    defaultValue: 'mornings',
    label: 'Label',
    labels: [
      { id: 'mornings', name: 'Mornings' },
      { id: 'family', name: 'Family' },
      { id: 'deep-work', name: 'Deep work' },
    ],
    nameField: {
      counterLabel: (length: number, maxLength: number) => `${length} of ${maxLength} characters`,
      errorMessages: { valueMissing: 'Write a name for the label' },
      helper: 'Letters and spaces, up to 30.',
      label: 'Label name',
      placeholder: 'Weekends',
    },
    noneLabel: 'None',
    onCreate: fn(),
    onCreateOpenChange: fn(),
    onValueChange: fn(),
  },
  decorators: [column],
} satisfies Meta<typeof LabelPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const NoLabels: Story = {
  tags: ['!dev'],
  args: { defaultValue: null, labels: [] },
};

export const Creating: Story = {
  tags: ['!dev'],
  args: { defaultCreateOpen: true },
};

export const EmptyName: Story = {
  tags: ['!dev'],
  args: {
    createError: 'Write a name for the label',
    defaultCreateOpen: true,
  },
};

export const NameTaken: Story = {
  tags: ['!dev'],
  args: {
    createError: 'You already have a label with that name.',
    defaultCreateOpen: true,
    defaultName: 'mornings',
    existing: { actionLabel: 'Use Mornings', id: 'mornings' },
  },
};

export const Adding: Story = {
  tags: ['!dev'],
  args: { adding: true, defaultCreateOpen: true, defaultName: 'Weekends' },
};

export const LimitReached: Story = {
  tags: ['!dev'],
  args: {
    createDisabled: true,
    createDisabledReason: 'You have 50 labels, the most there can be. Delete one to add another.',
  },
};
