import type { Meta, StoryObj } from '@storybook/react-vite';
import { LoadMore } from '@/components/molecules/load-more';

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/LoadMore',
  component: LoadMore,
  tags: ['beta'],
  args: {
    hasMore: true,
    label: 'Load more habits',
    loadingReason: 'Loading more habits',
    onLoadMore: () => {},
    status: '20 of 54 habits',
  },
} satisfies Meta<typeof LoadMore>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Loading: Story = { tags: ['!dev'], args: { loading: true } };

export const AllShown: Story = {
  tags: ['!dev'],
  args: { hasMore: false, status: 'All 54 habits' },
};

export const WithError: Story = {
  tags: ['!dev'],
  args: { error: 'We could not load more habits. Try again.' },
};
