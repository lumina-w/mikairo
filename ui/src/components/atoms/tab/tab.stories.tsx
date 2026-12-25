import * as Tabs from '@radix-ui/react-tabs';
import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Tab } from '@/components/atoms/tab';

// A tab only works inside a tab list, here the sunken track a tab list draws; its panel is
// mounted and hidden, so the tab's aria-controls points at a real element. Typed on its own:
// inferred inline, the union of Tab's props collapses the story args to never.
const inList: Decorator = (Story, { parameters }) => (
  <div className="flex justify-center">
    <Tabs.Root value={(parameters as { selected?: boolean }).selected ? 'month' : ''}>
      <Tabs.List
        aria-label="Period"
        className="inline-flex h-control-md rounded-control bg-surface-sunken p-1"
      >
        <Story />
      </Tabs.List>
      <Tabs.Content value="month" forceMount className="sr-only">
        This month
      </Tabs.Content>
    </Tabs.Root>
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Tab',
  component: Tab,
  tags: ['beta'],
  args: { children: 'Month', value: 'month' },
  decorators: [inList],
} satisfies Meta<typeof Tab>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };
export const Focus: Story = {
  tags: ['!dev'],
  parameters: { selected: true, pseudo: { focusVisible: ['button'] } },
};
export const Selected: Story = { tags: ['!dev'], parameters: { selected: true } };
export const Disabled: Story = {
  tags: ['!dev'],
  args: { disabled: true, disabledReason: 'Nothing logged this quarter yet' },
};
