import type { Meta, StoryObj } from '@storybook/react-vite';
import { MikairoLoader } from './mikairo-loader';
import { Modes, Usage } from '../../../.storybook/showcase';

const meta = {
  title: 'Molecules',
  component: MikairoLoader,
  args: { label: 'Loading Mikairo content' },
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component: 'Animated Mikairo isotype loader for indeterminate waits and loading states.',
      },
    },
  },
} satisfies Meta<typeof MikairoLoader>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Use the loader when content is not available yet and the wait duration is unknown.',
      },
    },
  },
  render: (args) => (
    <Modes>
      <Usage
        title="Default"
        use="Give the loader an accessible label that describes the content being loaded."
      >
        <MikairoLoader {...args} />
      </Usage>
    </Modes>
  ),
};

export const Sizes: Story = {
  parameters: {
    docs: {
      description: { story: 'Choose a size that fits the surrounding control or content region.' },
    },
  },
  render: (args) => (
    <Modes>
      <Usage
        title="Sizes"
        use="Small sizes fit inline controls; larger sizes suit standalone loading regions."
      >
        {[16, 24, 32, 48].map((size) => (
          <MikairoLoader key={size} {...args} size={size} />
        ))}
      </Usage>
    </Modes>
  ),
};
