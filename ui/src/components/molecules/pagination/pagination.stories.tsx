import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { Pagination } from '@/components/molecules/pagination';

// The width of a phone, where the page numbers give way to the status.
const phone: Decorator = (Story) => (
  <div className="w-70 max-w-full rounded-card border border-border p-3">
    <Story />
  </div>
);

// The width of a dialog, where the page numbers fit.
const wide: Decorator = (Story) => (
  <div className="w-120">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/Pagination',
  component: Pagination,
  tags: ['beta'],
  args: {
    firstPageReason: 'This is the first page',
    label: 'Pages of notifications',
    lastPageReason: 'This is the last page',
    nextLabel: 'Next page',
    onPageChange: () => {},
    page: 2,
    pageCount: 5,
    pageLabel: (page: number) => `Page ${page}`,
    previousLabel: 'Previous page',
    status: 'Page 2 of 5',
  },
  decorators: [wide],
} satisfies Meta<typeof Pagination>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const ManyPages: Story = {
  tags: ['!dev'],
  args: { page: 6, pageCount: 12, status: 'Page 6 of 12' },
};

export const FirstPage: Story = {
  tags: ['!dev'],
  args: { page: 1, status: 'Page 1 of 5' },
};

export const LastPage: Story = {
  tags: ['!dev'],
  args: { page: 5, status: 'Page 5 of 5' },
};

export const Phone: Story = { tags: ['!dev'], decorators: [phone] };
