import * as RadioGroup from '@radix-ui/react-radio-group';
import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import {
  ColorSwatch,
  type ColorSwatchColor,
  type ColorSwatchProps,
} from '@/components/atoms/color-swatch';

// The 12 colors in the order of the design palette, with the names the product would pass.
const palette: [ColorSwatchColor, string][] = [
  ['blue', 'Blue'],
  ['indigo', 'Indigo'],
  ['violet', 'Violet'],
  ['fuchsia', 'Fuchsia'],
  ['rose', 'Rose'],
  ['orange', 'Orange'],
  ['amber', 'Amber'],
  ['lime', 'Lime'],
  ['green', 'Green'],
  ['teal', 'Teal'],
  ['cyan', 'Cyan'],
  ['slate', 'Slate'],
];

// A radio swatch only works inside a radio group, here one named like the ColorPicker names it.
// A static swatch is shown on its own.
const inGroup: Decorator = (Story, { args, parameters }) => {
  const { color, variant } = args as unknown as ColorSwatchProps;
  if (variant === 'static')
    return (
      <div className="flex justify-center">
        <Story />
      </div>
    );
  return (
    <div className="flex justify-center">
      <RadioGroup.Root
        aria-label="Color"
        value={(parameters as { checked?: boolean }).checked ? color : ''}
      >
        <Story />
      </RadioGroup.Root>
    </div>
  );
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/ColorSwatch',
  component: ColorSwatch,
  tags: ['beta'],
  args: { color: 'blue', label: 'Blue' },
  decorators: [inGroup],
} satisfies Meta<typeof ColorSwatch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Checked: Story = { tags: ['!dev'], parameters: { checked: true } };
export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
export const FocusChecked: Story = {
  tags: ['!dev'],
  parameters: { checked: true, pseudo: { focusVisible: ['button'] } },
};
export const RadioTeal: Story = {
  tags: ['!dev'],
  args: { color: 'teal', label: 'Teal' },
  parameters: { checked: true },
};
export const Static: Story = { tags: ['!dev'], args: { variant: 'static' } };
export const StaticRose: Story = {
  tags: ['!dev'],
  args: { variant: 'static', color: 'rose', label: 'Rose' },
};
export const Palette: Story = {
  tags: ['!dev'],
  parameters: { checked: true },
  render: () => (
    <div className="grid grid-cols-6">
      {palette.map(([color, label]) => (
        <ColorSwatch key={color} color={color} label={label} />
      ))}
    </div>
  ),
};
export const StaticPalette: Story = {
  tags: ['!dev'],
  args: { variant: 'static' },
  render: () => (
    <div className="grid grid-cols-6 gap-2">
      {palette.map(([color, label]) => (
        <ColorSwatch key={color} color={color} label={label} variant="static" />
      ))}
    </div>
  ),
};
