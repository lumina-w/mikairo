import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Plus } from 'lucide-react';
import { Button } from '@/components/atoms/button';
import { Text } from '@/components/atoms/text';
import { Breadcrumb } from '@/components/molecules/breadcrumb';
import { PageTemplate } from '@/components/templates/page-template';
import { DesktopFrame } from '@/foundations/desktop-frame';
import { cn } from '@/lib/cn';

/**
 * The content column the page fills, drawn as a visible frame so a left-aligned title still reads
 * centred in its card: phone wide by default, tablet wide with `parameters.wide`, and on the
 * shared 1280 px screen with `parameters.desktop`.
 */
const column: Decorator = (Story, { parameters }) => {
  if (parameters.desktop)
    return (
      <DesktopFrame height="auto">
        <div className="p-8">
          <div className="mx-auto max-w-page rounded-card border border-border p-6">
            <Story />
          </div>
        </div>
      </DesktopFrame>
    );
  return (
    <div
      className={cn(
        'w-full rounded-card border border-border p-3',
        parameters.wide ? 'max-w-180' : 'max-w-90',
      )}
    >
      <Story />
    </div>
  );
};

const newGoal = (
  <Button size="sm" icon={Plus}>
    New goal
  </Button>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Templates/PageTemplate',
  component: PageTemplate,
  tags: ['beta'],
  args: {
    title: 'Settings',
    children: (
      <Text as="p" variant="body" tone="muted">
        The content of the page.
      </Text>
    ),
  },
  argTypes: {
    children: { control: false },
    actions: { control: false },
    breadcrumb: { control: false },
  },
  decorators: [column],
} satisfies Meta<typeof PageTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithDescription: Story = {
  tags: ['!dev'],
  args: { title: 'Archive', description: 'Habits you paused or finished, with their history.' },
};

export const WithActions: Story = {
  tags: ['!dev'],
  args: { title: 'Goals', actions: newGoal },
};

export const WithBreadcrumb: Story = {
  tags: ['!dev'],
  args: {
    title: 'Read 12 books',
    description: 'Leisure, 2027',
    actions: newGoal,
    breadcrumb: (
      <Breadcrumb
        label="Where this page is"
        items={[
          { label: 'Vision', href: '#vision' },
          { label: '2027', href: '#2027' },
          { label: 'Read 12 books', href: '#objective', current: true },
        ]}
      />
    ),
  },
};

export const WithSectionMenu: Story = {
  tags: ['!dev'],
  args: {
    title: 'Reports',
    description: 'How each period went.',
    actions: newGoal,
    sectionMenuLabel: 'Go to a section',
    children: ['Summary', 'By area', 'Goals'].map((name) => (
      <section key={name}>
        <Text as="h2" variant="heading3">
          {name}
        </Text>
        <Text as="p" variant="body" tone="muted">
          The content of the section.
        </Text>
      </section>
    )),
  },
  parameters: { desktop: true },
};

export const EmptyPage: Story = {
  tags: ['!dev'],
  args: {
    title: 'Goals',
    description: 'What you want to achieve each week, month and quarter.',
    actions: newGoal,
    children: undefined,
    emptyState: {
      illustration: 'empty-dashboard',
      title: 'No goals yet',
      children: 'Set one goal for the period, with metrics that tell when you met it.',
      action: <Button icon={Plus}>New goal</Button>,
    },
  },
};

export const WrapActions: Story = {
  tags: ['!dev'],
  args: {
    title: 'Goals of this quarter',
    description: 'What you work towards until March.',
    actions: newGoal,
    wrapActions: true,
  },
};

export const HiddenTitle: Story = { tags: ['!dev'], args: { title: 'Today', hideTitle: true } };

export const HiddenTitleWithActions: Story = {
  tags: ['!dev'],
  args: { title: 'Goals', hideTitle: true, actions: newGoal },
};

// The scrolled frame shows the title line over the content that passes behind it.
export const Scrolled: Story = {
  tags: ['!dev'],
  args: {
    title: 'Goals',
    actions: newGoal,
    children: Array.from({ length: 12 }, (_, index) => (
      <Text key={index} as="p" variant="body" tone="muted">
        {`Goal ${index + 1}`}
      </Text>
    )),
  },
  decorators: [
    (Story) => (
      <div
        ref={(frame) => frame?.scrollTo(0, 60)}
        role="region"
        aria-label="Scrolled page"
        className="max-h-50 overflow-y-auto bg-bg"
      >
        <Story />
      </div>
    ),
  ],
};

export const Tablet: Story = {
  tags: ['!dev'],
  args: {
    title: 'Goals',
    description: 'What you work towards this quarter.',
    actions: newGoal,
  },
  parameters: { wide: true },
};

export const Desktop: Story = {
  tags: ['!dev'],
  args: {
    title: 'Goals',
    description: 'What you work towards this quarter.',
    actions: newGoal,
  },
  parameters: { desktop: true },
};
