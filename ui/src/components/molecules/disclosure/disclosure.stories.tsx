import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@/components/atoms/text';
import { Disclosure } from '@/components/molecules/disclosure';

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

/** A column up to 480 px, like the Plan tab of a habit; it fills a narrower preview. */
const decorators: Meta['decorators'] = [
  (Story) => (
    <div className="w-full max-w-120">
      <Story />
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

export const Open: Story = { tags: ['!dev'], args: { defaultOpen: true } };

export const Hover: Story = { tags: ['!dev'], parameters: { pseudo: { hover: ['button'] } } };

export const Focus: Story = {
  tags: ['!dev'],
  parameters: { pseudo: { focusVisible: ['button'] } },
};
