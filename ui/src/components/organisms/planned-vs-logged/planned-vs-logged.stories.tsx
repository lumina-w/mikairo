import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { PlannedVsLogged } from '@/components/organisms/planned-vs-logged';

/** A phone-wide column, like the Time section of a report. */
const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-80">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Organisms/PlannedVsLogged',
  component: PlannedVsLogged,
  tags: ['beta'],
  args: {
    label: 'Focused against scheduled time',
    locale: 'en-US',
    nameHeader: 'Habit',
    focusedLabel: 'Focused',
    scheduledLabel: 'Scheduled',
    valueText: (focused: string, scheduled: string) => `${focused} of ${scheduled}`,
    items: [
      { id: 'work', label: 'Deep work', focusedMinutes: 1020, scheduledMinutes: 1200 },
      { id: 'study', label: 'Study English', focusedMinutes: 150, scheduledMinutes: 240 },
      { id: 'gym', label: 'Gym', focusedMinutes: 45, scheduledMinutes: 30 },
    ],
  },
  argTypes: {
    formatMinutes: { control: false },
    items: { control: false },
    valueText: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof PlannedVsLogged>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Groups: Story = {
  tags: ['!dev'],
  args: {
    label: 'Focused against scheduled time by area',
    nameHeader: 'Area',
    items: [
      { id: 'work', label: 'Work', focusedMinutes: 1500, scheduledMinutes: 1800, color: 'amber' },
      { id: 'mind', label: 'Mind', focusedMinutes: 300, scheduledMinutes: 240, color: 'violet' },
    ],
  },
};

export const OneTotal: Story = {
  tags: ['!dev'],
  args: {
    items: [{ id: 'all', label: 'All habits', focusedMinutes: 1215, scheduledMinutes: 1470 }],
  },
};

export const OverSchedule: Story = {
  tags: ['!dev'],
  args: {
    items: [
      { id: 'gym', label: 'Gym', focusedMinutes: 95, scheduledMinutes: 60 },
      { id: 'read', label: 'Reading', focusedMinutes: 140, scheduledMinutes: 120 },
    ],
  },
};

export const NothingFocused: Story = {
  tags: ['!dev'],
  args: {
    items: [
      { id: 'work', label: 'Deep work', focusedMinutes: 0, scheduledMinutes: 600 },
      { id: 'walk', label: 'Walk', focusedMinutes: 40, scheduledMinutes: 0 },
    ],
  },
};

export const OwnFormat: Story = {
  tags: ['!dev'],
  args: {
    formatMinutes: (minutes: number) => {
      const hours = Math.floor(minutes / 60);
      const rest = Math.round(minutes % 60);
      return hours ? `${hours} h ${rest} min` : `${rest} min`;
    },
  },
};
