import type { Meta, StoryObj } from '@storybook/react-vite';
import { PhotoField } from '@/components/molecules/photo-field';

// A drawn portrait, so the stories need no file and no network.
const photo =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8'%3E%3Crect width='8' height='8' fill='%23e8b04a'/%3E%3Ccircle cx='4' cy='3' r='1.6' fill='%23fff'/%3E%3Cellipse cx='4' cy='7.6' rx='3' ry='2.6' fill='%23fff'/%3E%3C/svg%3E";

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/PhotoField',
  component: PhotoField,
  tags: ['beta'],
  args: {
    label: 'Photo',
    name: 'Ana Torres',
    chooseLabel: 'Add photo',
    removeLabel: 'Remove photo',
    help: 'JPG, PNG or WebP. Only you see it.',
    onChoose: () => undefined,
  },
} satisfies Meta<typeof PhotoField>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const WithPhoto: Story = {
  tags: ['!dev'],
  args: { photo, chooseLabel: 'Change photo', onRemove: () => undefined },
};
export const Loading: Story = {
  tags: ['!dev'],
  args: { loading: true, loadingReason: 'Preparing your photo' },
};
export const WithError: Story = {
  tags: ['!dev'],
  args: { error: 'We could not read this image. Try another one.' },
};
