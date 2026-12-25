import type { Decorator, Meta, StoryObj } from '@storybook/react-vite';
import { ExportStatusCard } from '@/components/molecules/export-status-card';

// A typed decorator: an inline one would make Storybook infer the union props as never.
const width: Decorator = (Story) => (
  <div className="w-full max-w-120">
    <Story />
  </div>
);

// Only Docs and Playground are listed; the other stories are tested and shown by the Docs page.
const meta = {
  title: 'Molecules/ExportStatusCard',
  component: ExportStatusCard,
  tags: ['beta'],
  args: {
    title: 'Your data',
    status: 'idle',
    detail: 'A ZIP with everything you saved, as JSON and CSV. We email you the link.',
    exportLabel: 'Export my data',
    onExport: () => undefined,
  },
  decorators: [width],
} satisfies Meta<typeof ExportStatusCard>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Playground: Story = {};

export const Pending: Story = {
  tags: ['!dev'],
  args: {
    status: 'pending',
    statusLabel: 'Preparing',
    detail:
      'We are preparing your archive. We will email you and notify you here when it is ready.',
    exportLabel: undefined,
    onExport: undefined,
  },
};
export const Ready: Story = {
  tags: ['!dev'],
  args: {
    status: 'ready',
    statusLabel: 'Ready',
    detail: 'ZIP, 2.4 MB. The link works until 24 December, 18:00.',
    downloadLabel: 'Download the archive',
    href: '#archive.zip',
    exportLabel: undefined,
    onExport: undefined,
  },
};
export const Failed: Story = {
  tags: ['!dev'],
  args: {
    status: 'failed',
    statusLabel: 'Failed',
    detail: 'We could not prepare your archive. Your data is safe; try again.',
    exportLabel: 'Try again',
  },
};
export const Offline: Story = {
  tags: ['!dev'],
  args: { exportDisabled: true, exportDisabledReason: 'You are offline. Connect to export.' },
};
