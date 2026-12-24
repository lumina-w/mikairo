import { useState, useSyncExternalStore } from 'react';
import { Toast, type ToastTone } from '@/components/molecules/toast/toast';
import { cn } from '@/lib/cn';

/** What a screen passes with a toast besides its message. */
export interface ToastOptions {
  /** Called when the person presses Undo. */
  onUndo?: () => void;
  /** `success` confirms what the person just did; `info` tells something new. */
  tone?: ToastTone;
  /** Shows an Undo button with this label. */
  undoLabel?: string;
}

/** A toast to show: its message and options. */
export interface ToastInput extends ToastOptions {
  /** The message, passed by the product in its language. */
  message: string;
}

/** Where the toasts sit on a phone: at the screen edge, above the bottom nav, or above the mini timer too. */
export type ToasterPlacement = 'edge' | 'bottomNav' | 'miniTimer';

export interface ToasterProps {
  /** Extra classes for the region. */
  className?: string;
  /** Shows a close button on each toast with this accessible name, such as "Close". */
  dismissLabel?: string;
  /** Names the live region for assistive technology, such as "Notifications". */
  label: string;
  /** Where the toasts sit on a phone; on a wide screen they always sit at the bottom right. */
  placement?: ToasterPlacement;
  /**
   * Shows this toast again and again instead of the ones raised with toast(), inside its parent
   * at phone width. Only for documentation previews, where each preview needs its own toast.
   */
  preview?: ToastInput;
}

interface Entry extends ToastInput {
  id: number;
}

let current: Entry | null = null;
let nextId = 1;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Shows a toast in the Toaster; a new one replaces the one on screen. */
export function toast(message: string, options: ToastOptions = {}) {
  current = { ...options, message, id: nextId++ };
  emit();
}

/** Removes the toast on screen at once, such as when the person leaves the screen it was about. */
export function dismissToast() {
  if (!current) return;
  current = null;
  emit();
}

/** The bottom offset of each phone placement, shared by what floats like a toast, such as UpdateNotice. */
export const placementClasses: Record<ToasterPlacement, string> = {
  bottomNav: 'bottom-[calc(var(--mk-size-bottom-nav)+var(--mk-space-3))]',
  edge: 'bottom-3',
  miniTimer: 'bottom-[calc(var(--mk-size-bottom-nav)+var(--mk-size-mini-timer)+var(--mk-space-4))]',
};

/**
 * The live region where toasts appear: render it once, at the root of the product, and raise
 * toasts with `toast()`. It shows one toast at a time, a new one replacing the current one, at the
 * bottom of a phone and at the bottom right of a wide screen, above every other layer except
 * tooltips. The region is `aria-live="polite"`, so each toast is announced without moving the
 * focus.
 */
export function Toaster({
  className,
  dismissLabel,
  label,
  placement = 'edge',
  preview,
}: ToasterProps) {
  const shared = useSyncExternalStore(
    subscribe,
    () => current,
    () => null,
  );
  const [round, setRound] = useState(0);
  const entry: Entry | null = preview ? { ...preview, id: round } : shared;

  return (
    <section
      aria-label={label}
      aria-live="polite"
      className={cn(
        'pointer-events-none inset-x-3 z-(--mk-z-index-toast) flex justify-center',
        // A preview sits inside its frame at phone width, so several fit one documentation page.
        preview ? 'absolute' : 'fixed md:inset-x-auto md:right-6 md:bottom-6 md:justify-end',
        placementClasses[placement],
        className,
      )}
    >
      {entry && (
        <Toast
          key={entry.id}
          tone={entry.tone}
          className="pointer-events-auto"
          {...(dismissLabel ? { dismissLabel } : {})}
          {...(entry.undoLabel ? { undoLabel: entry.undoLabel, onUndo: entry.onUndo } : {})}
          onDismiss={() => {
            if (preview) setRound((value) => value + 1);
            else if (current?.id === entry.id) dismissToast();
          }}
        >
          {entry.message}
        </Toast>
      )}
    </section>
  );
}
