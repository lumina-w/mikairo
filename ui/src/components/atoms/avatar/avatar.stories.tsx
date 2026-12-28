import type { Meta, StoryObj } from '@storybook/react-vite';
import { Avatar } from '@/components/atoms/avatar';

// A drawn portrait, so the stories need no file and no network.
const photo =
  "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 8 8'%3E%3Crect width='8' height='8' fill='%23e8b04a'/%3E%3Ccircle cx='4' cy='3' r='1.6' fill='%23fff'/%3E%3Cellipse cx='4' cy='7.6' rx='3' ry='2.6' fill='%23fff'/%3E%3C/svg%3E";

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Atoms/Avatar',
  component: Avatar,
  tags: ['beta'],
  args: { name: 'Ana Torres' },
} satisfies Meta<typeof Avatar>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Photo: Story = { tags: ['!dev'], args: { src: photo } };
export const Small: Story = { tags: ['!dev'], args: { size: 'sm' } };
export const Large: Story = { tags: ['!dev'], args: { size: 'lg' } };
export const PhotoFailed: Story = { tags: ['!dev'], args: { src: 'data:image/png;base64,' } };
