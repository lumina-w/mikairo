import { CircleAlert, CircleCheck, Info, type LucideIcon, TriangleAlert, X } from 'lucide-react';
import {
  type ComponentProps,
  isValidElement,
  type ReactNode,
  useEffect,
  useEffectEvent,
  useRef,
  useState,
} from 'react';
import { Icon, type IconTone } from '@/components/atoms/icon/icon';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Link } from '@/components/atoms/link/link';
import { Text } from '@/components/atoms/text/text';
import { cn } from '@/lib/cn';
import { focusNeighbour } from '@/lib/focus';

export type BannerTone = 'info' | 'success' | 'warning' | 'error';

/** A banner the person can close, or one that stays until the product removes it. */
export type BannerDismissProps =
  | {
      /** The accessible name of the close button, an X with no visible text, such as "Dismiss". */
      dismissLabel: string;
      /**
       * Called once the dismissed banner has faded out; the banner then renders nothing. The focus
       * has already moved to the next control of the page, or the previous one at the end of it.
       */
      onDismiss?: () => void;
    }
  | {
      /** Left out with `onDismiss`, the banner has no close button: it stays while it applies. */
      dismissLabel?: never;
      onDismiss?: never;
    };

export type BannerProps = Omit<ComponentProps<'div'>, 'children' | 'ref' | 'role' | 'title'> &
  BannerDismissProps & {
    /**
     * The follow-up with visible text: a small secondary or ghost Button when it acts on the page,
     * such as "Try again", a standalone Link when it goes somewhere, such as "See report", or a
     * Fragment of several Buttons, the main one last, laid out in a row that wraps. Buttons sit at
     * the end of the banner. `null` when there is nothing to
     * do: the banner is then as high as its text.
     */
    action: ReactNode;
    /** The body: what happened or what to do, passed by the product in its language. */
    children: string;
    /** The icon that leads the message, such as `CalendarX2`; the tone's own icon by default. */
    icon?: LucideIcon;
    /** A short heading in bold, passed by the product in its language. */
    title: string;
    /** The kind of message; each tone has its own icon and surface. */
    tone?: BannerTone;
  };

const tones: Record<BannerTone, { background: string; icon: LucideIcon; iconTone: IconTone }> = {
  error: { background: 'bg-danger-subtle', icon: CircleAlert, iconTone: 'danger' },
  info: { background: 'bg-info-subtle', icon: Info, iconTone: 'info' },
  success: { background: 'bg-success-subtle', icon: CircleCheck, iconTone: 'success' },
  warning: { background: 'bg-warning-subtle', icon: TriangleAlert, iconTone: 'warning' },
};

/** Reads a duration token in milliseconds, with a fallback where the tokens are not loaded. */
function readDuration(element: HTMLElement | null, token: string, fallback: number) {
  if (!element) return fallback;
  const value = Number.parseFloat(getComputedStyle(element).getPropertyValue(token));
  return Number.isFinite(value) ? value : fallback;
}

/**
 * A message about a page or a form, inside the content. Each tone leads with its own icon, so a
 * status is never told by colour alone. Error is announced at once (`role="alert"`); the other
 * tones are polite (`role="status"`). A dismissed banner fades out, then calls `onDismiss`.
 */
export function Banner({
  action,
  children,
  className,
  dismissLabel,
  icon: customIcon,
  onDismiss,
  title,
  tone = 'info',
  ...props
}: BannerProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [state, setState] = useState<'shown' | 'leaving' | 'gone'>('shown');
  const { background, icon: toneIcon, iconTone } = tones[tone];
  const icon = customIcon ?? toneIcon;
  const isLink = isValidElement(action) && action.type === Link;
  const hasAction = action !== null && action !== undefined && typeof action !== 'boolean';

  // Read at the end of the fade, so a new callback passed meanwhile does not restart it.
  const dismissed = useEffectEvent(() => onDismiss?.());

  useEffect(() => {
    if (state !== 'leaving') return;
    const timer = setTimeout(
      () => {
        // The close button had the focus and is about to go: hand it to the next control.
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
    <div
      ref={ref}
      role={tone === 'error' ? 'alert' : 'status'}
      data-tone={tone}
      className={cn(
        'flex w-full max-w-(--mk-size-banner) min-w-0 animate-fade-in items-start gap-inline rounded-card p-inset-card text-fg transition-opacity duration-base ease-standard',
        hasAction && 'min-h-32',
        background,
        state === 'leaving' && 'opacity-0',
        className,
      )}
      {...props}
    >
      {/* One line of the label style high, so the icon sits on the first line of text. */}
      <span className="flex h-lh shrink-0 items-center text-style-label">
        <Icon icon={icon} tone={iconTone} />
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <Text as="p" variant="label" className="font-(weight:--mk-font-weight-semibold)">
          {title}
        </Text>
        <Text as="p" variant="bodySm">
          {children}
        </Text>
        {/* A button is a filled box, so it sits further from the text than a link does. */}
        {hasAction && (
          <div
            className={cn('flex flex-wrap gap-inline', !isLink && 'mt-2 justify-end self-stretch')}
          >
            {action}
          </div>
        )}
      </div>
      {dismissLabel !== undefined && (
        <IconButton
          variant="ghost"
          icon={X}
          aria-label={dismissLabel}
          className="-my-3 -me-3"
          onClick={() => setState('leaving')}
        />
      )}
    </div>
  );
}
