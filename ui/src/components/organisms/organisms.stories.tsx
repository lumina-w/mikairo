import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { Button } from '../atoms/button';
import { Inline } from '../atoms/layout';
import { ConfirmDialog } from './confirm-dialog';
import { Dialog } from './dialog';
import { ToastRegion } from './toast-region';
import { Modes, Usage } from '../../../.storybook/showcase';

const meta = {
  title: 'Organisms',
  parameters: {
    layout: 'padded',
    docs: {
      description: {
        component:
          'Complete interaction patterns that manage dialogs, confirmations, and transient feedback.',
      },
    },
  },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

export const DialogVariants: Story = {
  parameters: {
    docs: {
      description: {
        story:
          'Dialogs and sheets keep focused tasks in context and provide an explicit close path.',
      },
    },
  },
  render: function Render() {
    const [dialogOpen, setDialogOpen] = useState(false);
    const [sheetOpen, setSheetOpen] = useState(false);

    return (
      <Modes>
        <Usage
          title="Dialog and sheet"
          use="Use a dialog for focused decisions; a sheet adapts the same pattern to narrow screens."
        >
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
        </Usage>
      </Modes>
    );
  },
};

export const Confirmation: Story = {
  parameters: {
    docs: {
      description: { story: 'Ask for confirmation before an irreversible or destructive action.' },
    },
  },
  render: function Render() {
    const [open, setOpen] = useState(false);

    return (
      <Modes>
        <Usage
          title="Confirmation"
          use="State the consequence clearly and label the confirm action with the operation it performs."
        >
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
        </Usage>
      </Modes>
    );
  },
};

export const Toasts: Story = {
  parameters: {
    docs: {
      description: {
        story: 'Toasts acknowledge completed actions and can offer a brief undo action.',
      },
    },
  },
  render: function Render() {
    const [message, setMessage] = useState<string | null>(null);

    return (
      <Modes>
        <Usage
          title="Toast"
          use="Use for brief, non-blocking feedback; include an action only when it is directly useful."
        >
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
        </Usage>
      </Modes>
    );
  },
};
