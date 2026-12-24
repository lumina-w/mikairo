import type { Meta, StoryObj } from '@storybook/react-vite';
import { Switch } from '@/components/atoms/switch';

/** A phone-wide settings column, like the habit form; a bare track hugs its own width. */
const decorators: Meta['decorators'] = [
  (Story, { args }) => (
    <div className={args.hideLabel ? 'w-fit' : 'w-72'}>
      <Story />
    </div>
  ),
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Switch',
  component: Switch,
  tags: ['beta'],
  args: { label: 'Reminders' },
  decorators,
} satisfies Meta<typeof Switch>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const On: Story = { tags: ['!dev'], args: { defaultChecked: true } };
export const LinkToBlock: Story = {
  tags: ['!dev'],
  args: { label: 'Link to the block', defaultChecked: true },
};
export const HiddenLabel: Story = { tags: ['!dev'], args: { hideLabel: true } };
export const HiddenLabelOn: Story = {
  tags: ['!dev'],
  args: { hideLabel: true, defaultChecked: true },
};
export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };
export const HoverOn: Story = {
  tags: ['!dev'],
  args: { defaultChecked: true },
  parameters: { pseudo: { hover: ['button'] } },
};
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
export const Disabled: Story = {
  tags: ['!dev'],
  args: { label: 'Focus phase alerts', disabled: true, disabledReason: 'Not available offline' },
};
export const DisabledOn: Story = {
  tags: ['!dev'],
  args: {
    label: 'Daily summary',
    disabled: true,
    disabledReason: 'Turn on notifications first',
    defaultChecked: true,
  },
};
