import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { PlanItemRow, type PlanItemRowMovedProps } from '@/components/molecules/plan-item-row';

/** A phone-wide column, like the plan under the focus timer. */
const inColumn: Decorator = (Story) => (
  <div className="w-full max-w-80">
    <Story />
  </div>
);

// A row with no bar or controls is only as wide as its words, so its frame hugs it in the middle.
const hug: Decorator = (Story) => (
  <div className="mx-auto w-fit">
    <Story />
  </div>
);

const move = (title: string) => ({
  label: `Move ${title}`,
  instructions: 'Use the up and down arrow keys to move it',
  onMove: () => undefined,
});

const remove = (title: string) => ({
  label: `Remove ${title} from the plan`,
  onRemove: () => undefined,
});

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/PlanItemRow',
  component: PlanItemRow,
  tags: ['beta'],
  args: {
    title: 'Buy running shoes',
    move: move('Buy running shoes'),
    remove: remove('Buy running shoes'),
  },
  argTypes: {
    move: { control: false },
    remove: { control: false },
  },
  decorators: [inColumn],
} satisfies Meta<typeof PlanItemRow>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Moved: Story = {
  tags: ['!dev'],
  args: { moved: true, movedLabel: 'Moved' },
};

export const LongTitle: Story = {
  tags: ['!dev'],
  args: {
    title: 'Compare the cushioning of three trail running shoes before the long run',
    moved: true,
    movedLabel: 'Moved',
  },
};

export const Done: Story = { tags: ['!dev'], args: { done: true } };

export const Setup: Story = { tags: ['!dev'], args: { variant: 'setup' } };

export const SetupMoved: Story = {
  tags: ['!dev'],
  args: { variant: 'setup', moved: true, movedLabel: 'Moved' },
};

export const ReadOnly: Story = {
  tags: ['!dev'],
  decorators: [hug],
  args: { readOnly: true, readOnlyReason: 'The session has ended', done: false },
};

export const ReadOnlyDone: Story = {
  tags: ['!dev'],
  decorators: [hug],
  args: {
    readOnly: true,
    readOnlyReason: 'The session has ended',
    done: true,
    moved: true,
    movedLabel: 'Moved',
  },
};

export const CheckboxHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['input'] } },
};

export const CheckboxFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['input'] } },
};

const movedBadge: PlanItemRowMovedProps = { moved: true, movedLabel: 'Moved' };

const plan: Array<{ badge: PlanItemRowMovedProps; done: boolean; title: string }> = [
  { title: 'Plan the long run route', badge: movedBadge, done: true },
  { title: 'Buy running shoes', badge: {}, done: false },
  { title: 'Book the physio', badge: {}, done: false },
];

export const InList: Story = {
  tags: ['!dev'],
  render: () => (
    <ul className="m-0 p-0">
      {plan.map((item) => (
        <PlanItemRow
          key={item.title}
          as="li"
          divider
          title={item.title}
          defaultDone={item.done}
          move={move(item.title)}
          remove={remove(item.title)}
          {...item.badge}
        />
      ))}
    </ul>
  ),
};

export const SetupList: Story = {
  tags: ['!dev'],
  render: () => (
    <ul className="m-0 p-0">
      {plan.map((item) => (
        <PlanItemRow
          key={item.title}
          as="li"
          divider
          variant="setup"
          title={item.title}
          move={move(item.title)}
          remove={remove(item.title)}
          {...item.badge}
        />
      ))}
    </ul>
  ),
};
