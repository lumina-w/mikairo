import type { ReactNode } from 'react';
import { Button } from '../atoms/button';
import { Dialog } from './dialog';

export interface ConfirmDialogProps {
  open: boolean;
  title: ReactNode;
  confirmLabel: string;
  cancelLabel: string;
  closeLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  description?: ReactNode;
  children?: ReactNode;
  destructive?: boolean;
  loading?: boolean;
  loadingLabel?: ReactNode;
}

/** Confirmation composition that focuses the safer action before the destructive one. */
export function ConfirmDialog({
  open,
  title,
  confirmLabel,
  cancelLabel,
  closeLabel,
  onConfirm,
  onCancel,
  description,
  children,
  destructive = false,
  loading = false,
  loadingLabel,
}: ConfirmDialogProps) {
  return (
    <Dialog
      closeLabel={closeLabel}
      description={description}
      initialFocus="first-action"
      kind="alert"
      onClose={onCancel}
      open={open}
      title={title}
      footer={
        <>
          <Button onClick={onCancel} variant="secondary">
            {cancelLabel}
          </Button>
          <Button
            loading={loading}
            loadingLabel={loadingLabel}
            onClick={onConfirm}
            variant={destructive ? 'danger' : 'primary'}
          >
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}
