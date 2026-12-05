import type { Meta, StoryObj } from '@storybook/react-vite';
import * as controls from './controls.catalog';
import * as indicators from './indicators.catalog';
import * as utilities from './utilities.catalog';

const meta = {
  title: 'Atoms',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Foundational Mikairo interface components. Each story explains when to use the component and shows its supported states on light and dark surfaces.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const Buttons: Story = controls.Buttons;
export const FormControls: Story = controls.FormControls;
export const Separators: Story = controls.Separators;
export const Statuses: Story = indicators.Statuses;
export const ProgressAndStreak: Story = indicators.ProgressAndStreak;
export const SurfaceAndBrand: Story = indicators.SurfaceAndBrand;
export const FeedbackAndStatus: Story = utilities.FeedbackAndStatus;
export const CompositionAndActions: Story = utilities.CompositionAndActions;
export const PageAndDocumentationPrimitives: Story = utilities.PageAndDocumentationPrimitives;
