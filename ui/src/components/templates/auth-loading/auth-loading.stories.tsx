import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { AuthLoading } from '@/components/templates/auth-loading';

/** A phone-wide page, short enough for a documentation preview. */
const phone: Decorator = (Story) => (
  <div className="w-80">
    <Story />
  </div>
);

const meta = {
  title: 'Templates/AuthLoading',
  component: AuthLoading,
  tags: ['beta'],
  args: {
    label: 'Loading',
    productName: 'Mi Kairo',
    className: 'min-h-80',
  },
  decorators: [phone],
} satisfies Meta<typeof AuthLoading>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};
