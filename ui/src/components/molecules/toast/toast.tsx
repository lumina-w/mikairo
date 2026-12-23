import { CircleCheck, Info, type LucideIcon, X } from 'lucide-react';
import { type ComponentProps, useEffect, useEffectEvent, useRef, useState } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Icon } from '@/components/atoms/icon/icon';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { focusNeighbour } from '@/lib/focus';

/** A toast confirms or informs; a warning or an error needs the person, so it is a Banner. */
export type ToastTone = 'success' | 'info';

export interface ToastProps extends Omit<ComponentProps<'div'>, 'children' | 'ref' | 'role'> {
  /** The message, passed by the product in its language. */
  children: string;
  /** Shows a close button, an X with no visible text, with this accessible name. */
  dismissLabel?: string;
  /** Called once the toast has dwelt or been closed and faded out; it then renders nothing. */
  onDismiss?: () => void;
  /** Called when the person presses Undo; the toast then leaves. */
  onUndo?: () => void;
  /** `success` confirms what the person just did; `info` tells something new. */
  tone?: ToastTone;
  /** Shows an Undo button with this label, the only action a toast can carry. */
  undoLabel?: string;
}

const icons: Record<ToastTone, LucideIcon> = {
  info: Info,
  success: CircleCheck,
};

/** Reads a duration token in milliseconds, with a fallback where the tokens are not loaded. */
function readDuration(element: HTMLElement | null, token: string, fallback: number) {
  if (!element) return fallback;
  const value = Number.parseFloat(getComputedStyle(element).getPropertyValue(token));
  return Number.isFinite(value) ? value : fallback;
}

/**
 * A short confirmation that something happened, on the inverse surface. It stays for
 * `--mk-timing-toast-dwell`, which reduced motion does not shorten, pauses while the pointer or
 * the focus is on it, then fades out and calls `onDismiss`. Each tone leads with its own icon.
 * A toast carries no role: it is rendered inside the Toaster's `aria-live="polite"` region,
 * which announces it.
 */
export function Toast({
  children,
  className,
  onBlur,
  dismissLabel,
  onDismiss,
  onFocus,
  onMouseEnter,
  onMouseLeave,
  onUndo,
  tone = 'success',
  undoLabel,
  ...props
}: ToastProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const remaining = useRef<number | null>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [state, setState] = useState<'shown' | 'leaving' | 'gone'>('shown');
  const paused = hovered || focused;

  useEffect(() => {
    if (paused || state !== 'shown') return;
    remaining.current ??= readDuration(ref.current, '--mk-timing-toast-dwell', 3200);
    const started = Date.now();
    const timer = setTimeout(() => setState('leaving'), remaining.current);
    return () => {
      clearTimeout(timer);
      remaining.current = Math.max(0, (remaining.current ?? 0) - (Date.now() - started));
    };
  }, [paused, state]);

  // Read at the end of the fade, so a new callback passed meanwhile does not restart it.
  const dismissed = useEffectEvent(() => onDismiss?.());

  useEffect(() => {
    if (state !== 'leaving') return;
    const timer = setTimeout(
      () => {
        // A button of the toast had the focus and is about to go: hand it to the next control.
        if (ref.current?.contains(ref.current.ownerDocument.activeElement))
          focusNeighbour(ref.current);
        setState('gone');
        dismissed();
      },
      readDuration(ref.current, '--mk-motion-duration-base', 200),
    );
    return () => clearTimeout(timer);
  }, [state]);

  if (state === 'gone') return null;
  return (
    // The pointer and focus handlers only pause the dwell; the toast itself is no control.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={ref}
      data-tone={tone}
      data-paused={paused || undefined}
      className={cn(
        'flex min-h-12 w-fit min-w-(--mk-size-toast-min) max-w-(--mk-size-dialog-sm) animate-toast-in items-start gap-inline rounded-card bg-toast-bg px-4 py-3 text-toast-fg shadow-float forced-colors:border forced-colors:border-[CanvasText] transition-[opacity,translate] duration-base ease-standard',
        state === 'leaving' && 'translate-y-2 opacity-0 motion-reduce:translate-y-0',
        className,
      )}
      onMouseEnter={(event) => {
        setHovered(true);
        onMouseEnter?.(event);
      }}
      onMouseLeave={(event) => {
        setHovered(false);
        onMouseLeave?.(event);
      }}
      onFocus={(event) => {
        setFocused(true);
        onFocus?.(event);
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
        onBlur?.(event);
      }}
      {...props}
    >
      {/* One line of the body-sm style high, so the icon sits on the first line of text. */}
      <span className="flex h-lh shrink-0 items-center text-style-body-sm">
        <Icon icon={icons[tone]} size="sm" />
      </span>
      <Text as="p" variant="bodySm" className="min-w-0 flex-1 text-toast-fg">
        {children}
      </Text>
      {undoLabel && (
        <Button
          variant="toast"
          size="sm"
          className="-my-1.5"
          onClick={() => {
            onUndo?.();
            setState('leaving');
          }}
        >
          {undoLabel}
        </Button>
      )}
      {dismissLabel && (
        <IconButton
          variant="toast"
          icon={X}
          aria-label={dismissLabel}
          className="-my-2.5 -me-2"
          onClick={() => setState('leaving')}
        />
      )}
    </div>
  );
}
