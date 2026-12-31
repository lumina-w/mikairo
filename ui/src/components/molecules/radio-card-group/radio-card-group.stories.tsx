import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Minus, Sparkles, Sprout } from 'lucide-react';
import { RadioCardGroup, type RadioCardOption } from '@/components/molecules/radio-card-group';

const build: RadioCardOption = {
  value: 'build',
  label: 'Build habits',
  description: 'Start routines that move you forward',
  icon: Sprout,
};
const quit: RadioCardOption = {
  value: 'quit',
  label: 'Quit habits',
  description: 'Leave behind what holds you back',
  icon: Minus,
};
const both: RadioCardOption = {
  value: 'both',
  label: 'Both',
  description: 'Build some and quit others',
  icon: Sparkles,
};
const intent = [build, quit, both];

// A typed decorator: an inline one would make Storybook infer the union props as never. Two
// columns need a group at least 480 px wide.
const column: Decorator = (Story, { parameters }) => (
  <div className={(parameters as { wide?: boolean }).wide ? 'w-full max-w-2xl' : 'w-full max-w-md'}>
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/RadioCardGroup',
  component: RadioCardGroup,
  tags: ['beta'],
  args: { legend: 'What do you want to do?', name: 'intent', options: intent },
  argTypes: { options: { control: false } },
  decorators: [column],
} satisfies Meta<typeof RadioCardGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Selected: Story = { tags: ['!dev'], args: { defaultValue: 'build' } };
export const WithHint: Story = {
  tags: ['!dev'],
  args: { hint: 'You can change it later in your profile' },
};
export const Required: Story = { tags: ['!dev'], args: { required: true } };
export const Optional: Story = { tags: ['!dev'], args: { optionalLabel: '(optional)' } };
export const Plain: Story = {
  tags: ['!dev'],
  args: {
    options: [
      { value: 'build', label: 'Build habits' },
      { value: 'quit', label: 'Quit habits' },
      { value: 'both', label: 'Both' },
    ],
  },
};
export const TwoColumns: Story = {
  tags: ['!dev'],
  args: { columns: 2 },
  parameters: { wide: true },
};
export const ThreeColumns: Story = {
  tags: ['!dev'],
  args: {
    columns: 3,
    size: 'sm',
    legend: 'Horizon',
    defaultValue: '30',
    options: [
      { value: '7', label: '7 days' },
      { value: '30', label: '30 days' },
      { value: '90', label: '90 days' },
    ],
  },
  parameters: { wide: true },
};
export const Small: Story = { tags: ['!dev'], args: { size: 'sm', defaultValue: 'quit' } };
export const LegendHidden: Story = { tags: ['!dev'], args: { legendHidden: true } };
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['[data-tone]:first-child'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  args: { defaultValue: 'build' },
  parameters: { pseudo: { focusVisible: ['[role=radio][data-state=checked]'] } },
};
export const Invalid: Story = {
  tags: ['!dev'],
  args: { required: true, error: 'Choose what you want to do to continue' },
};
export const OptionDisabled: Story = {
  tags: ['!dev'],
  args: {
    options: [
      build,
      quit,
      { ...both, disabled: true, disabledReason: 'Available after your first week' },
    ],
  },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    defaultValue: 'build',
    disabled: true,
    disabledReason: 'Fixed once your plan is ready',
  },
};
