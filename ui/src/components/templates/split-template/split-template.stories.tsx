import type { Meta, StoryObj } from '@storybook/react-vite';
import { Card } from '@/components/atoms/card';
import { Text } from '@/components/atoms/text';
import { SplitTemplate } from '@/components/templates/split-template';
import { deviceFrame } from '@/foundations/desktop-frame';

/** A stand-in column: a Card with a title and a few lines, as tall as `lines` asks. */
function Column({ lines, title }: { lines: number; title: string }) {
  return (
    <Card as="section" className="flex flex-col gap-2">
      <Text as="h2" variant="heading3">
        {title}
      </Text>
      {Array.from({ length: lines }, (_, index) => (
        <Text key={index} variant="bodySm" tone="muted">
          {`Line ${index + 1} of the ${title.toLowerCase()}.`}
        </Text>
      ))}
    </Card>
  );
}

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Templates/SplitTemplate',
  component: SplitTemplate,
  tags: ['beta'],
  args: {
    children: <Column title="Calendar" lines={6} />,
    aside: <Column title="Selected day" lines={3} />,
  },
  argTypes: { children: { control: false }, aside: { control: false } },
  // A phone-wide box by default; `parameters.desktop` draws the 1280 px screen, as high as the columns.
  decorators: [deviceFrame('w-full max-w-90', { className: 'p-8', height: 'auto' })],
} satisfies Meta<typeof SplitTemplate>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Desktop: Story = { tags: ['!dev'], parameters: { desktop: true } };

export const AsideHidden: Story = { tags: ['!dev'], args: { asideBelowDesktop: 'hide' } };

export const DesktopMd: Story = {
  tags: ['!dev'],
  args: { asideWidth: 'md' },
  parameters: { desktop: true },
};

export const DesktopEqual: Story = {
  tags: ['!dev'],
  args: {
    asideWidth: 'equal',
    align: 'start',
    children: <Column title="Wallet" lines={5} />,
    aside: <Column title="Streak freezes" lines={2} />,
  },
  parameters: { desktop: true },
};

export const DesktopStart: Story = {
  tags: ['!dev'],
  args: { align: 'start' },
  parameters: { desktop: true },
};
