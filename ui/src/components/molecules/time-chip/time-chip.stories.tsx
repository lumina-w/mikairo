import type { Meta, StoryObj } from '@storybook/react-vite';
import { TimeChip } from '@/components/molecules/time-chip';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/TimeChip',
  component: TimeChip,
  tags: ['beta'],
  args: {
    time: '07:50',
    locale: 'es-CO',
    hourCycle: 'h23',
    removeLabel: 'Remove reminder 07:50',
    onRemove: () => undefined,
  },
} satisfies Meta<typeof TimeChip>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Clock: Story = {
  tags: ['!dev'],
  args: { icon: 'clock', time: '18:30', removeLabel: 'Remove time 18:30' },
};

export const WithoutIcon: Story = {
  tags: ['!dev'],
  args: { icon: 'none' },
};

export const English: Story = {
  tags: ['!dev'],
  args: {
    time: '18:30',
    locale: 'en-US',
    hourCycle: 'h12',
    removeLabel: 'Remove reminder 06:30 PM',
  },
};

export const LocaleClock: Story = {
  tags: ['!dev'],
  args: {
    time: '07:50:00',
    locale: 'en-US',
    hourCycle: undefined,
    removeLabel: 'Remove reminder 07:50 AM',
  },
};

export const Add: Story = {
  tags: ['!dev'],
  args: { variant: 'add', label: 'Add time', onClick: () => undefined },
};

export const AddDisabled: Story = {
  tags: ['!dev'],
  args: {
    variant: 'add',
    label: 'Add time',
    onClick: () => undefined,
    disabled: true,
    disabledReason: 'A habit has up to 10 reminders',
  },
};

export const RemoveHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button[aria-label="Remove reminder 07:50"]'] } },
};

export const RemoveFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button[aria-label="Remove reminder 07:50"]'] } },
};

export const AddHover: Story = {
  ...Add,
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['button[data-variant="add"]'] } },
};

export const AddFocus: Story = {
  ...Add,
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button[data-variant="add"]'] } },
};
