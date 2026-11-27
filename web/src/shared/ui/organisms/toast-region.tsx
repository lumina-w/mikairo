import { AlertTriangle, CheckCircle2, Info, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/shared/lib/cn';
import { useToastStore, type ToastTone } from '@/shared/ui/organisms/toast-store';

const AUTO_DISMISS_MS = 3200;

const icons: Record<ToastTone, typeof Info> = {
  success: CheckCircle2,
  info: Info,
  warning: AlertTriangle,
  error: XCircle,
};

const iconColor: Record<ToastTone, string> = {
  success: 'text-success',
  info: 'text-info',
  warning: 'text-warning',
  error: 'text-danger',
};

/**
 * Live region for toasts (Feedback spec): inverted surface, auto-dismiss after
 * 3.2 s, paused while hovered or focused. Errors are announced assertively.
 */
export function ToastRegion({ raised = false }: { raised?: boolean }) {
  const current = useToastStore((state) => state.current);
  const dismiss = useToastStore((state) => state.dismiss);
  const [paused, setPaused] = useState(false);
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => {
    if (!current || paused) return;
    timer.current = window.setTimeout(() => dismiss(current.id), AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer.current);
  }, [current, paused, dismiss]);

  const Icon = current ? icons[current.tone] : Info;
  return (
    <>
      <div role="status" aria-live="polite" className="sr-only">
        {current && current.tone !== 'error' ? current.message : ''}
      </div>
      <div role="alert" className="sr-only">
        {current?.tone === 'error' ? current.message : ''}
      </div>
      {current ? (
        // Pausing the auto-dismiss on hover or focus helps users read it (WCAG 2.2.1); it has no action of its own.
        // eslint-disable-next-line jsx-a11y/no-static-element-interactions
        <div
          className={cn(
            'fixed inset-x-3 z-50 flex animate-toast-in items-center gap-3 rounded-card bg-toast-bg px-4 py-3 text-toast-fg shadow-float md:inset-x-auto md:right-6 md:bottom-6 md:max-w-sm',
            raised ? 'bottom-40' : 'bottom-24',
          )}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocus={() => setPaused(true)}
          onBlur={() => setPaused(false)}
        >
          <Icon
            size={18}
            strokeWidth={1.75}
            aria-hidden="true"
            className={cn('flex-none', iconColor[current.tone])}
          />
          <p className="min-w-0 flex-1 text-sm font-medium">{current.message}</p>
          {current.coins ? (
            <span className="flex-none text-sm font-bold text-gold tabular-nums">
              +{current.coins}
            </span>
          ) : null}
          {current.action ? (
            <button
              type="button"
              className="min-h-tap flex-none rounded-control px-2 text-sm font-semibold text-primary-hover focus-visible:outline-2 focus-visible:outline-primary"
              onClick={() => {
                current.action?.onAction();
                dismiss(current.id);
              }}
            >
              {current.action.label}
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
