import type { Meta, StoryObj } from '@storybook/react-vite';
import { MikairoLoader } from './mikairo-loader';

const meta = {
  title: 'Molecules/MikairoLoader',
  component: MikairoLoader,
  args: { label: 'Loading Mikairo content' },
  parameters: { layout: 'centered' },
} satisfies Meta<typeof MikairoLoader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Sizes: Story = {
  render: (args) => (
    <div className="flex items-center gap-6">
      {[16, 24, 32, 48].map((size) => (
        <MikairoLoader key={size} {...args} size={size} />
      ))}
    </div>
  ),
};
