import type { Meta, StoryObj } from '@storybook/react-vite';
import { Breadcrumb } from '@/components/molecules/breadcrumb';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/Breadcrumb',
  component: Breadcrumb,
  tags: ['beta'],
  args: {
    label: 'Branch of the habit',
    items: [
      { label: 'Health', href: '#area-health' },
      { label: 'Movement', href: '#category-movement' },
      { label: 'Walk', href: '#subcategory-walk' },
    ],
  },
} satisfies Meta<typeof Breadcrumb>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithLabel: Story = {
  tags: ['!dev'],
  args: {
    items: [
      { label: 'Health', href: '#area-health' },
      { label: 'Movement', href: '#category-movement' },
      { label: 'Walk', href: '#subcategory-walk' },
      { label: 'Mornings', href: '#label-mornings' },
    ],
  },
};

export const CurrentPage: Story = {
  tags: ['!dev'],
  args: {
    label: 'Goal',
    items: [
      { label: 'Quarter', href: '#goals-quarter' },
      { label: 'Q1 2027', href: '#goals-q1' },
      { label: 'Run a half marathon', href: '#goal-half-marathon', current: true },
    ],
  },
};

export const PlainStep: Story = {
  tags: ['!dev'],
  args: {
    label: 'Goal',
    items: [
      { label: 'Year', href: '#goals-year' },
      { label: '2027', current: true },
    ],
  },
};

export const LinkHover: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { hover: ['a[href="#category-movement"]'] } },
};

export const LinkFocus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['a[href="#category-movement"]'] } },
};

export const Narrow: Story = {
  tags: ['!dev'],
  args: {
    items: [
      { label: 'Personal growth', href: '#area' },
      { label: 'Learning and languages', href: '#category' },
      { label: 'Reading in English', href: '#subcategory' },
    ],
  },
  // A narrow column drawn as a frame, so the preview centres it while the trail wraps inside.
  decorators: [
    (Story) => (
      <div className="w-60 rounded-card border border-border p-3">
        <Story />
      </div>
    ),
  ],
};

/** The trail as the heading of a group, such as the habits of a category in Today. */
export const GroupHeading: Story = {
  tags: ['!dev'],
  args: {
    headingLevel: 3,
    items: [
      { label: 'Health', href: '#health' },
      { label: 'Physical health', href: '#physical-health' },
    ],
    label: undefined,
  } as unknown as Story['args'],
};
