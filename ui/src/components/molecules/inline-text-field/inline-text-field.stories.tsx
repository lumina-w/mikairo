import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { fn } from 'storybook/test';
import { InlineTextField } from '@/components/molecules/inline-text-field';

const counterLabel = (length: number, maxLength: number) => `${length} of ${maxLength} characters`;

/** A phone-wide column, like the Plan tab of a habit. */
const phoneColumn: Decorator = (Story) => (
  <div className="w-full max-w-80">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/InlineTextField',
  component: InlineTextField,
  tags: ['beta'],
  args: {
    label: 'New item',
    placeholder: 'Add an item',
    helper: 'Enter adds it, Esc cancels',
    maxLength: 120,
    counterLabel,
    tooShortMessage: 'Write at least one character',
    locale: 'en',
    onSubmit: fn(),
    onCancel: fn(),
  },
  argTypes: { counterLabel: { control: false } },
  decorators: [phoneColumn],
} satisfies Meta<typeof InlineTextField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Rename: Story = {
  tags: ['!dev'],
  args: {
    mode: 'rename',
    saveLabel: 'Save',
    cancelLabel: 'Cancel',
    label: 'Rename Buy running shoes',
    defaultValue: 'Buy running shoes',
    helper: 'Enter saves it, Esc keeps the title',
  },
};

export const Filled: Story = { tags: ['!dev'], args: { defaultValue: 'Plan the long run route' } };

export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['div:has(> input)'] } },
};

export const Focus: Story = { tags: ['!dev'], parameters: { pseudo: { focusVisible: ['input'] } } };

export const WithError: Story = {
  tags: ['!dev'],
  args: { error: 'This backlog already holds 300 items' },
};

export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Editing the backlog needs a connection' },
};
