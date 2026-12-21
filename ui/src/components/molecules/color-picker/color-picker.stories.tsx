import type { Meta, StoryObj } from '@storybook/react-vite';
import { ColorPicker, type ColorPickerLabels } from '@/components/molecules/color-picker';

// The names the product would pass, in its language.
const colorLabels: ColorPickerLabels = {
  amber: 'Amber',
  blue: 'Blue',
  cyan: 'Cyan',
  fuchsia: 'Fuchsia',
  green: 'Green',
  indigo: 'Indigo',
  lime: 'Lime',
  orange: 'Orange',
  rose: 'Rose',
  slate: 'Slate',
  teal: 'Teal',
  violet: 'Violet',
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/ColorPicker',
  component: ColorPicker,
  tags: ['beta'],
  args: { label: 'Color', colorLabels },
  argTypes: { colorLabels: { control: false } },
} satisfies Meta<typeof ColorPicker>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Chosen: Story = { tags: ['!dev'], args: { defaultValue: 'teal' } };
export const LabelHidden: Story = { tags: ['!dev'], args: { labelHidden: true } };
export const LabelHiddenChosen: Story = {
  tags: ['!dev'],
  args: { labelHidden: true, defaultValue: 'violet' },
};
export const Hover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['[role="radio"][value="indigo"]'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['[role="radio"][value="blue"]'] } },
};
export const FocusChosen: Story = {
  tags: ['!dev'],
  args: { defaultValue: 'teal' },
  parameters: { pseudo: { focusVisible: ['[role="radio"][value="teal"]'] } },
};
