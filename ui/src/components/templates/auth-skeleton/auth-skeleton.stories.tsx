import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { AuthSkeleton } from '@/components/templates/auth-skeleton';

/** A phone-wide page, short enough for a documentation preview. */
const phone: Decorator = (Story) => (
  <div className="w-80">
    <Story />
  </div>
);

/** A 1066 px wide page shown at 0.3 of its size, 320 px like the phone previews. */
const wide: Decorator = (Story) => (
  <div className="w-[1066px] overflow-hidden" style={{ zoom: 0.3 }}>
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Templates/AuthSkeleton',
  component: AuthSkeleton,
  tags: ['beta'],
  args: {
    label: 'Loading',
    productName: 'Mi Kairo',
    tagline: 'Small habits, every day, on your own calendar.',
    className: 'min-h-0',
  },
  decorators: [phone],
} satisfies Meta<typeof AuthSkeleton>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Wide: Story = { tags: ['!dev'], decorators: [wide] };

export const OneField: Story = { tags: ['!dev'], args: { fields: 1 } };

export const ThreeFields: Story = { tags: ['!dev'], args: { fields: 3 } };

export const FourFields: Story = { tags: ['!dev'], args: { fields: 4 } };
