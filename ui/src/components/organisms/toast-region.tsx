import { AlertTriangle, CheckCircle2, Info, XCircle, type LucideIcon } from 'lucide-react';
import {
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type MouseEvent,
  type ReactNode,
} from 'react';
import { cn } from '../../lib/cn';
import { Button } from '../atoms/button';
import { Icon } from '../atoms/icon';
import { VisuallyHidden } from '../atoms/text';

export type ToastTone = 'success' | 'info' | 'warning' | 'error';

export interface ToastAction {
  label: string;
  onAction: () => void;
}

export interface ToastRegionProps {
  message: ReactNode | null;
  onDismiss: () => void;
  tone?: ToastTone;
  action?: ToastAction;
  durationMs?: number;
  pauseOnInteraction?: boolean;
  className?: string;
}

const icons: Record<ToastTone, LucideIcon> = {
  success: CheckCircle2,
  info: Info,
  warning: AlertTriangle,
  error: XCircle,
};

/** A single global toast with announcements and timing controlled by props. */
export function ToastRegion({
  message,
  onDismiss,
  tone = 'info',
  action,
  durationMs = 3200,
  pauseOnInteraction = true,
  className,
}: ToastRegionProps) {
  const [paused, setPaused] = useState(false);
  const timeout = useRef<number | undefined>(undefined);
  const IconComponent = icons[tone];

  useEffect(() => {
    if (message == null || durationMs <= 0 || paused) return;

    timeout.current = window.setTimeout(onDismiss, durationMs);
    return () => window.clearTimeout(timeout.current);
  }, [message, durationMs, paused, onDismiss]);

  if (message == null) return null;

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setPaused(false);
  };
  const pause = () => {
    if (pauseOnInteraction) setPaused(true);
  };
  const resume = () => {
    if (pauseOnInteraction) setPaused(false);
  };
  const handleAction = (event: MouseEvent<HTMLButtonElement>) => {
    event.preventDefault();
    action?.onAction();
    onDismiss();
  };

  // Hover and focus pause auto-dismiss so the notification remains readable.
  /* eslint-disable jsx-a11y/no-static-element-interactions */
  return (
    <>
      <VisuallyHidden
        aria-atomic="true"
        aria-live={tone === 'error' ? 'assertive' : 'polite'}
        role={tone === 'error' ? 'alert' : 'status'}
      >
        {message}
      </VisuallyHidden>
      <div
        className={cn('mk-toast-region', `mk-toast-region--${tone}`, className)}
        onBlur={handleBlur}
        onFocus={pause}
        onMouseEnter={pause}
        onMouseLeave={resume}
      >
        <Icon className="mk-toast-region__icon" icon={IconComponent} size="md" />
        <div aria-hidden="true" className="mk-toast-region__message">
          {message}
        </div>
        {action ? (
          <Button
            className="mk-toast-region__action"
            onClick={handleAction}
            size="sm"
            variant="ghost"
          >
            {action.label}
          </Button>
        ) : null}
      </div>
    </>
  );
  /* eslint-enable jsx-a11y/no-static-element-interactions */
}
