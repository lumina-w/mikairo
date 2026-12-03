import type { Meta, StoryObj } from '@storybook/react-vite';
import * as patterns from './molecules.catalog';
import * as loader from './mikairo-loader.catalog';

const meta = {
  title: 'Molecules',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Reusable Mikairo patterns composed from atoms. Stories describe the purpose of each pattern and show it in context.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Feedback: Story = patterns.Feedback;
export const FormPatterns: Story = patterns.FormPatterns;
export const NavigationAndData: Story = patterns.NavigationAndData;
export const MikairoLoader = loader.Default;
export const LoaderSizes = loader.Sizes;
