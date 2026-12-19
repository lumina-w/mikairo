import type { Meta, StoryObj } from '@storybook/react-vite';
import { CalendarCell } from '@/components/atoms/calendar-cell';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/CalendarCell',
  component: CalendarCell,
  tags: ['beta'],
  args: {
    children: '19',
    'aria-label': 'Saturday, December 19, 2026',
  },
  decorators: [
    (Story) => (
      <div className="flex justify-center p-4">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CalendarCell>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
export const Today: Story = { tags: ['!dev'], args: { today: true } };
export const Selected: Story = { tags: ['!dev'], args: { selected: true } };
export const SelectedHover: Story = {
  tags: ['!dev'],
  args: { selected: true },
  parameters: { pseudo: { hover: ['button'] } },
};
export const SelectedToday: Story = { tags: ['!dev'], args: { selected: true, today: true } };
export const Outside: Story = {
  tags: ['!dev'],
  args: { outside: true, children: '30', 'aria-label': 'Monday, November 30, 2026' },
};
export const Disabled: Story = { tags: ['!dev'], args: { disabled: true } };
export const Month: Story = {
  tags: ['!dev'],
  args: { kind: 'month', children: 'Dec', 'aria-label': 'Dec 2026', className: 'w-20' },
};
export const Year: Story = {
  tags: ['!dev'],
  args: { kind: 'year', children: '2026', 'aria-label': undefined, className: 'w-20' },
};
