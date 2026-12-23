import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { PageLoading } from '@/components/templates/page-loading';
import { DesktopFrame } from '@/foundations/desktop-frame';
import { cn } from '@/lib/cn';

/**
 * The content column the loader fills: phone wide by default, tablet wide with `parameters.wide`,
 * and the whole page on the shared 1280 px screen with `parameters.desktop`.
 */
const column: Decorator = (Story, { parameters }) => {
  if (parameters.desktop)
    return (
      <DesktopFrame height="auto">
        <Story />
      </DesktopFrame>
    );
  return (
    <div className={cn('w-full', parameters.wide ? 'max-w-180' : 'max-w-80')}>
      <Story />
    </div>
  );
};

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Templates/PageLoading',
  component: PageLoading,
  tags: ['beta'],
  args: { label: 'Loading today' },
  decorators: [column],
} satisfies Meta<typeof PageLoading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const OneCard: Story = { tags: ['!dev'], args: { cards: 1 } };

export const FiveCards: Story = { tags: ['!dev'], args: { cards: 5 } };

export const WholePage: Story = {
  tags: ['!dev'],
  args: { mainId: 'main', className: 'min-h-0 pb-2' },
};

export const Tablet: Story = { tags: ['!dev'], args: { cards: 2 }, parameters: { wide: true } };

// The whole page before the shell renders; its height follows the cards so the preview has no
// empty screen under them.
export const Desktop: Story = {
  tags: ['!dev'],
  args: { mainId: 'main', className: 'min-h-0 lg:pb-8' },
  parameters: { desktop: true },
};
