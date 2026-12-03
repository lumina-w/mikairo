import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '../atoms/button';
import { Inline } from '../atoms/layout';
import { ConfirmDialog } from './confirm-dialog';
import { Dialog } from './dialog';
import { ToastRegion } from './toast-region';

const meta = {
  title: 'Organisms/Overlays and feedback',
  parameters: { layout: 'centered' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const DialogVariants: Story = {
  render: function Render() {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [sheetOpen, setSheetOpen] = useState(false);

    return (
      <Inline gap="3">
        <Button onClick={() => setDialogOpen(true)}>Open dialog</Button>
        <Button onClick={() => setSheetOpen(true)} variant="secondary">
          Open sheet
        </Button>
        <Dialog
          closeLabel="Close dialog"
          description="A reusable dialog keeps its content and actions supplied by the consumer."
          footer={<Button onClick={() => setDialogOpen(false)}>Continue</Button>}
          onClose={() => setDialogOpen(false)}
          open={dialogOpen}
          title="Dialog title"
        >
          <p>Compose the dialog with any content needed by the current product.</p>
        </Dialog>
        <Dialog
          closeLabel="Close sheet"
          kind="sheet"
          onClose={() => setSheetOpen(false)}
          open={sheetOpen}
          title="Sheet title"
        >
          <p>The sheet uses the same accessible dialog behavior on narrow screens.</p>
        </Dialog>
      </Inline>
    );
  },
};

export const Confirmation: Story = {
  render: function Render() {
    const [open, setOpen] = useState(false);

    return (
      <>
        <Button onClick={() => setOpen(true)} variant="danger">
          Remove item
        </Button>
        <ConfirmDialog
          cancelLabel="Cancel"
          closeLabel="Close dialog"
          confirmLabel="Remove"
          destructive
          description="This action cannot be undone."
          onCancel={() => setOpen(false)}
          onConfirm={() => setOpen(false)}
          open={open}
          title="Remove this item?"
        />
      </>
    );
  },
};

export const Toasts: Story = {
  render: function Render() {
    const [message, setMessage] = useState<string | null>(null);

    return (
      <>
        <Button onClick={() => setMessage('Your changes have been saved.')} variant="secondary">
          Show notification
        </Button>
        <ToastRegion
          action={{ label: 'Undo', onAction: () => setMessage('The change was undone.') }}
          message={message}
          onDismiss={() => setMessage(null)}
          tone="success"
        />
      </>
    );
  },
};
