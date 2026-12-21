import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { PageLoading } from '@/components/templates/page-loading';

/** A phone-wide content column, as inside the AppShell. */
const phone: Decorator = (Story) => (
  <div className="w-80">
    <Story />
  </div>
);

const meta = {
  title: 'Templates/PageLoading',
  component: PageLoading,
  tags: ['beta'],
  args: { label: 'Loading today' },
  decorators: [phone],
} satisfies Meta<typeof PageLoading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const OneCard: Story = { tags: ['!dev'], args: { cards: 1 } };

export const WholePage: Story = {
  tags: ['!dev'],
  args: { mainId: 'main', className: 'min-h-80' },
};
