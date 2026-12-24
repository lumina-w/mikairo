import type { Meta, StoryObj } from '@storybook/react-vite';
import { Text } from '@/components/atoms/text';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Text',
  component: Text,
  tags: ['beta'],
  args: { children: 'Your week, as you lived it' },
  // A line that wraps in a narrow preview stays centered like a short one.
  decorators: [
    (Story) => (
      <div className="text-center">
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof Text>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Display: Story = { tags: ['!dev'], args: { variant: 'display', as: 'h1' } };
export const Heading1: Story = { tags: ['!dev'], args: { variant: 'heading1', as: 'h1' } };
export const Heading2: Story = { tags: ['!dev'], args: { variant: 'heading2', as: 'h2' } };
export const Heading3: Story = { tags: ['!dev'], args: { variant: 'heading3', as: 'h3' } };
export const Title: Story = { tags: ['!dev'], args: { variant: 'title' } };
export const BodySm: Story = { tags: ['!dev'], args: { variant: 'bodySm' } };
export const Label: Story = { tags: ['!dev'], args: { variant: 'label', as: 'span' } };
export const Caption: Story = { tags: ['!dev'], args: { variant: 'caption' } };
export const Eyebrow: Story = { tags: ['!dev'], args: { variant: 'eyebrow', as: 'span' } };

export const Muted: Story = { tags: ['!dev'], args: { tone: 'muted' } };
export const Subtle: Story = { tags: ['!dev'], args: { tone: 'subtle' } };
export const Danger: Story = { tags: ['!dev'], args: { tone: 'danger' } };
export const Success: Story = { tags: ['!dev'], args: { tone: 'success' } };
export const Warning: Story = { tags: ['!dev'], args: { tone: 'warning' } };
export const Info: Story = { tags: ['!dev'], args: { tone: 'info' } };
