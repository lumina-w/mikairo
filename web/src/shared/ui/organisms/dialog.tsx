import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/shared/lib/cn';
import { IconButton } from '@/shared/ui/atoms/button';

export interface DialogProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  /** `sheet`: bottom sheet below 768 px and a centered dialog above (BottomSheet). `alert`: ConfirmDialog. `dialog`: centered. */
  kind?: 'sheet' | 'alert' | 'dialog';
  /** Element to focus when the dialog opens; defaults to the heading. */
  initialFocusRef?: RefObject<HTMLElement | null>;
  /** Hide the close button (alert dialogs close through their actions or Esc). */
  hideClose?: boolean;
  icon?: ReactNode;
  className?: string;
  size?: 'default' | 'wide';
}

/**
 * Modal built on the native `<dialog>` element: focus is trapped and the rest
 * of the page is inert while it is open, Esc closes it and focus returns to the
 * trigger. Implements BottomSheet, ConfirmDialog and the centered dialog.
 */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  kind = 'sheet',
  initialFocusRef,
  hideClose = false,
  icon,
  className,
  size = 'default',
}: DialogProps) {
  const { t } = useTranslation('common');
  const ref = useRef<HTMLDialogElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const returnFocus = useRef<HTMLElement | null>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      returnFocus.current = document.activeElement as HTMLElement | null;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      (initialFocusRef?.current ?? headingRef.current)?.focus();
    } else if (!open && dialog.open) {
      if (typeof dialog.close === 'function') dialog.close();
      else dialog.removeAttribute('open');
      returnFocus.current?.focus();
    }
  }, [open, initialFocusRef]);

  return (
    // Backdrop click is a pointer convenience; keyboard users close with Esc (native `cancel`).
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions
    <dialog
      ref={ref}
      role={kind === 'alert' ? 'alertdialog' : 'dialog'}
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={description ? descriptionId : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      onClick={(event) => {
        if (event.target === ref.current && kind !== 'alert') onClose();
      }}
      className={cn(
        'm-0 max-h-[100dvh] max-w-none bg-elevated p-0 text-ink shadow-lg backdrop:animate-fade-in backdrop:bg-scrim',
        kind === 'sheet' &&
          'fixed inset-x-0 top-auto bottom-0 w-full animate-sheet-in rounded-t-sheet md:inset-auto md:top-1/2 md:left-1/2 md:w-[min(30rem,calc(100vw-2rem))] md:-translate-1/2 md:rounded-sheet',
        kind !== 'sheet' &&
          'fixed top-1/2 left-1/2 w-[min(22.5rem,calc(100vw-2rem))] -translate-1/2 animate-dialog-in rounded-sheet',
        kind === 'dialog' && 'md:w-[min(30rem,calc(100vw-2rem))]',
        size === 'wide' &&
          'h-[90dvh] md:h-[90dvh] md:max-h-[90dvh] md:w-[min(70rem,calc(100vw-2rem))]',
        className,
      )}
    >
      {open ? (
        <div
          className={cn(
            'flex max-h-[90dvh] flex-col',
            kind === 'sheet' ? 'px-5 pt-3 pb-8 md:p-6' : 'p-6',
          )}
        >
          {kind === 'sheet' ? (
            <div
              aria-hidden="true"
              className="mx-auto mb-3 h-1 w-9 rounded-full bg-border md:hidden"
            />
          ) : null}
          <div className="flex items-start gap-3">
            {icon ? <div className="flex-none">{icon}</div> : null}
            <h2
              ref={headingRef}
              id={titleId}
              tabIndex={-1}
              className="min-w-0 flex-1 font-display text-lg font-bold text-ink focus:outline-none"
            >
              {title}
            </h2>
            {hideClose || kind === 'alert' ? null : (
              <IconButton label={t('actions.close')} onClick={onClose} className="-mt-2 -mr-2">
                <X size={20} strokeWidth={1.75} aria-hidden="true" />
              </IconButton>
            )}
          </div>
          {description ? (
            <div id={descriptionId} className="mt-2 text-sm text-ink-2">
              {description}
            </div>
          ) : null}
          {children ? <div className="mt-4 min-h-0 overflow-y-auto">{children}</div> : null}
          {footer ? <div className="mt-6 flex flex-wrap gap-3 [&>*]:flex-1">{footer}</div> : null}
        </div>
      ) : null}
    </dialog>
  );
}
