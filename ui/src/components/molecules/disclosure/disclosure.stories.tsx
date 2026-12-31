import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@/components/atoms/text';
import { Disclosure, type DisclosureProps } from '@/components/molecules/disclosure';

const done = ['Buy running shoes', 'Plan the long run route', 'Book the physio'];

const list = (
  <ul className="m-0 flex list-none flex-col gap-2 p-0 px-2">
    {done.map((title) => (
      <li key={title}>
        <Text as="span" variant="body" tone="muted">
          {title}
        </Text>
      </li>
    ))}
  </ul>
);

/**
 * A column up to 480 px, like the Plan tab of a habit; it fills a narrower preview. Under the story
 * sits an inert, invisible open copy in the same grid cell, so a closed preview already holds the
 * height of the open group and opening it does not push the page.
 */
const decorators: Meta['decorators'] = [
  (Story, { args }) => (
    <div className="grid w-full max-w-120">
      <div aria-hidden inert className="invisible [grid-area:1/1]">
        <Disclosure {...(args as DisclosureProps)} open />
      </div>
      <div className="[grid-area:1/1]">
        <Story />
      </div>
    </div>
  ),
];

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/Disclosure',
  component: Disclosure,
  tags: ['beta'],
  args: { label: 'Done', count: done.length, locale: 'en', children: list },
  argTypes: { children: { control: false } },
  decorators,
} satisfies Meta<typeof Disclosure>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithoutCount: Story = { tags: ['!dev'], args: { count: undefined } };

export const Information: Story = {
  tags: ['!dev'],
  args: {
    tone: 'info',
    label: 'How to read the board',
    count: undefined,
    defaultOpen: true,
    children: (
      <Text variant="bodySm" tone="muted">
        Move each card as things change. You decide when it is achieved.
      </Text>
    ),
  },
};

export const Open: Story = { tags: ['!dev'], args: { defaultOpen: true } };

export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };

export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
