import type { Meta, StoryObj } from '@storybook/react-vite';
import { useId } from 'react';
import { Input } from '@/components/atoms/input';
import { Label, type LabelProps } from '@/components/atoms/label';

// Each story pairs the label with its field, so the label names something and a disabled one is exempt from contrast.
function LabelledField(props: LabelProps) {
  const id = useId();
  return (
    <span className="flex w-64 flex-col gap-1">
      <Label {...props} htmlFor={id} />
      {props.disabled ? (
        <Input id={id} disabled disabledReason="Your email cannot change here" />
      ) : (
        <Input id={id} />
      )}
    </span>
  );
}

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Label',
  component: Label,
  tags: ['beta'],
  args: { children: 'Email' },
  render: (args) => <LabelledField {...args} />,
} satisfies Meta<typeof Label>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Optional: Story = {
  tags: ['!dev'],
  args: { children: 'Display name', optionalText: '(optional)' },
};
export const Disabled: Story = { tags: ['!dev'], args: { disabled: true } };
