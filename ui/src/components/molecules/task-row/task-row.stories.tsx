import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { ArrowDown, ArrowUp, Pencil, Trash2 } from 'lucide-react';
import type { MenuItem } from '@/components/molecules/menu';
import { TaskRow } from '@/components/molecules/task-row';
import { cn } from '@/lib/cn';

/**
 * A column up to 480 px, like the tasks of a goal, that the row fills. A docs preview clips what
 * floats out of it, so a row whose menu can open reserves the room of the menu below it.
 */
const inColumn: Decorator = (Story, { args }) => (
  <div
    className={cn(
      'w-full max-w-120',
      args.actions !== undefined && !args.readOnly && !args.disabled && 'pb-50',
    )}
  >
    <Story />
  </div>
);

const actions: MenuItem[] = [
  { value: 'edit', label: 'Edit', icon: Pencil, onSelect: () => undefined },
  { value: 'up', label: 'Move up', icon: ArrowUp, onSelect: () => undefined },
  { value: 'down', label: 'Move down', icon: ArrowDown, onSelect: () => undefined },
  { value: 'delete', label: 'Delete', icon: Trash2, tone: 'danger', onSelect: () => undefined },
];

const move = (title: string) => ({
  label: `Move ${title}`,
  instructions: 'Use the up and down arrow keys to move it',
  onMove: () => undefined,
});

const guitar = <a href="#objective">Learn to play the guitar</a>;

const plain = { actions: undefined, actionsLabel: undefined, move: undefined };

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/TaskRow',
  component: TaskRow,
  tags: ['beta'],
  args: {
    title: 'Ask three shops for a price',
    dateLabel: 'Due on Feb 14',
    dateTime: '2027-02-14',
    move: move('Ask three shops for a price'),
    actions,
    actionsLabel: 'Actions for Ask three shops for a price',
  },
  argTypes: {
    actions: { control: false },
    belongsTo: { control: false },
    move: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof TaskRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithoutDate: Story = {
  tags: ['!dev'],
  args: { ...plain, dateLabel: undefined, dateTime: undefined },
};

export const Late: Story = { tags: ['!dev'], args: { ...plain, lateLabel: 'Late' } };

export const Done: Story = {
  tags: ['!dev'],
  args: { ...plain, done: true, dateLabel: 'Done on Feb 12', dateTime: '2027-02-12T15:00:00Z' },
};

export const BelongsTo: Story = {
  tags: ['!dev'],
  args: { ...plain, lateLabel: 'Late', belongsTo: guitar },
};

export const ReadOnly: Story = {
  tags: ['!dev'],
  args: { ...plain, readOnly: true, readOnlyReason: 'The period is over' },
};

export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Saving the order' },
};

export const CheckboxHover: Story = {
  tags: ['!dev'],
  args: plain,
  parameters: { pseudo: { hover: ['input'] } },
};

export const CheckboxFocus: Story = {
  tags: ['!dev'],
  args: plain,
  parameters: { pseudo: { focusVisible: ['input'] } },
};

export const LongTitle: Story = {
  tags: ['!dev'],
  args: {
    title: 'Compare the sound of an acoustic guitar and a classical one before buying either',
    lateLabel: 'Late',
    belongsTo: guitar,
  },
};

const today = [
  { title: 'Ask three shops for a price', late: true, date: 'Due on Feb 14', day: '2027-02-14' },
  { title: 'Book the first lesson', late: false, date: 'Today', day: '2027-02-16' },
];

export const InList: Story = {
  tags: ['!dev'],
  render: () => (
    <ul className="m-0 p-0">
      {today.map((task) => (
        <TaskRow
          key={task.title}
          as="li"
          divider
          title={task.title}
          dateLabel={task.date}
          dateTime={task.day}
          lateLabel={task.late ? 'Late' : undefined}
          belongsTo={guitar}
        />
      ))}
    </ul>
  ),
};

export const OpensDetail: Story = {
  tags: ['!dev'],
  args: {
    ...plain,
    belongsTo: guitar,
    onTitleClick: () => undefined,
    titleHint: 'See the detail',
  },
};

export const WithDescription: Story = {
  tags: ['!dev'],
  args: {
    datePlace: 'end',
    description: 'The ones on 9th street, and the one Ana knows.',
    lateLabel: 'Late',
    onTitleClick: () => undefined,
    titleHint: 'See the detail',
  },
};

export const OrderBlocked: Story = {
  tags: ['!dev'],
  args: {
    move: {
      ...move('Ask three shops for a price'),
      disabledReason: 'Remove the filters to change the order',
    },
  },
};
