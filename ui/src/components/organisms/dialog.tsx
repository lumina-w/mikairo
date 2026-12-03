import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { IconButton } from '../atoms/button';
import { Icon } from '../atoms/icon';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  closeLabel: string;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  kind?: 'dialog' | 'alert' | 'sheet';
  size?: 'standard' | 'wide';
  initialFocus?: 'title' | 'first-action';
  hideClose?: boolean;
  className?: string;
}

/** Accessible, controlled modal composition built on the native dialog element. */
export function Dialog({
  open,
  onClose,
  title,
  closeLabel,
  description,
  children,
  footer,
  kind = 'dialog',
  size = 'standard',
  initialFocus = 'title',
  hideClose = false,
  className,
}: DialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
      const target =
        initialFocus === 'first-action'
          ? dialog.querySelector<HTMLElement>('.mk-dialog__footer button:not([disabled])')
          : headingRef.current;
      (target ?? headingRef.current)?.focus();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initialFocus]);

  // Native dialog backdrop click is a pointer convenience; Escape remains the keyboard path.
  /* eslint-disable jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */
  return (
    <dialog
      ref={dialogRef}
      role={kind === 'alert' ? 'alertdialog' : 'dialog'}
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      aria-modal="true"
      className={cn('mk-dialog', `mk-dialog--${kind}`, `mk-dialog--${size}`, className)}
      onCancel={(event) => {
        event.preventDefault();
        if (kind !== 'alert') onClose();
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current && kind !== 'alert') onClose();
      }}
    >
      {open ? (
        <div className="mk-dialog__layout">
          <header className="mk-dialog__header">
            <h2 ref={headingRef} className="mk-dialog__title" id={titleId} tabIndex={-1}>
              {title}
            </h2>
            {hideClose || kind === 'alert' ? null : (
              <IconButton
                className="mk-dialog__close"
                label={closeLabel}
                onClick={onClose}
                size="md"
              >
                <Icon icon={X} size="md" />
              </IconButton>
            )}
          </header>
          {description ? (
            <div className="mk-dialog__description" id={descriptionId}>
              {description}
            </div>
          ) : null}
          {children ? <div className="mk-dialog__body">{children}</div> : null}
          {footer ? <footer className="mk-dialog__footer">{footer}</footer> : null}
        </div>
      ) : null}
    </dialog>
  );
  /* eslint-enable jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions */
}
