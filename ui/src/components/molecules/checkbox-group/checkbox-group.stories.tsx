import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { BookOpen, Coffee, Coins, Home, LayoutGrid, Sprout, Target, UserRound } from 'lucide-react';
import { useState } from 'react';
import {
  CheckboxGroup,
  type CheckboxGroupOption,
  type CheckboxGroupProps,
} from '@/components/molecules/checkbox-group';

const areas: CheckboxGroupOption[] = [
  { value: 'health', label: 'Health' },
  { value: 'relationships', label: 'Relationships' },
  { value: 'work', label: 'Work' },
  { value: 'education', label: 'Education' },
  { value: 'money', label: 'Money' },
  { value: 'purpose', label: 'Purpose' },
  { value: 'leisure', label: 'Leisure' },
  { value: 'home', label: 'Home' },
];

const icons = [Sprout, UserRound, LayoutGrid, BookOpen, Coins, Target, Coffee, Home];
const descriptions = [
  'Sleep, food and movement',
  'Family, friends and partner',
  'Your job and career',
  'Courses and reading',
  'Saving and spending',
  'What gives your days meaning',
  'Rest and hobbies',
  'Your space and chores',
];

// The group is controlled: the story keeps the checked values, so the preview answers clicks
// like a product would.
function Render(args: CheckboxGroupProps) {
  const [value, setValue] = useState(args.value);
  return (
    <CheckboxGroup
      {...args}
      value={value}
      onValueChange={(next) => {
        setValue(next);
        args.onValueChange(next);
      }}
    />
  );
}

// A typed decorator: an inline one would make Storybook infer the union props as never. One
// column takes the width of its options, so the preview centres it; two columns need the 480 px
// of the `regular` container.
const width: Decorator = (Story, { args }) => (
  <div className={args.columns === 2 ? 'w-full max-w-120' : 'w-fit max-w-80'}>
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/CheckboxGroup',
  component: CheckboxGroup,
  tags: ['beta'],
  args: {
    legend: 'Choose up to three areas',
    name: 'focus_areas',
    options: areas,
    value: [],
    max: 3,
    labels: {
      counter: (count: number, max: number) => `${count} of ${max} chosen`,
      maxReached: 'You have already chosen three. Uncheck one to change it.',
    },
    onValueChange: () => {},
  },
  argTypes: {
    labels: { control: false },
    onValueChange: { control: false },
    options: { control: false },
  },
  decorators: [width],
  render: Render,
} satisfies Meta<typeof CheckboxGroup>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Partial: Story = { tags: ['!dev'], args: { value: ['health'] } };
export const AtMax: Story = {
  tags: ['!dev'],
  args: { value: ['health', 'work', 'money'] },
};
export const WithIcons: Story = {
  tags: ['!dev'],
  args: {
    options: areas.map((area, index) => ({
      ...area,
      icon: icons[index],
      description: descriptions[index],
    })),
  },
};
// With descriptions both columns fill their half, so the grid reads as one centred block.
export const TwoColumns: Story = {
  tags: ['!dev'],
  args: { columns: 2, options: WithIcons.args?.options },
};
export const WithHint: Story = {
  tags: ['!dev'],
  args: { hint: 'You can change them later in your profile.' },
};
export const Invalid: Story = {
  tags: ['!dev'],
  args: { error: 'Choose at least one area to go on.' },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: {
    value: ['health'],
    disabled: true,
    disabledReason: 'Saving your answer',
  },
};
export const LegendHidden: Story = { tags: ['!dev'], args: { legendHidden: true } };
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['input[value="health"]'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  args: { value: ['health'] },
  parameters: { pseudo: { focusVisible: ['input[value="health"]'] } },
};
