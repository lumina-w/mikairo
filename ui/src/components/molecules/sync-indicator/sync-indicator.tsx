import {
  CircleAlert,
  CloudCheck,
  CloudOff,
  CloudUpload,
  type LucideIcon,
  RefreshCw,
} from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/atoms/button/button';
import { Icon, type IconTone } from '@/components/atoms/icon/icon';
import { Popover } from '@/components/atoms/popover/popover';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { ListRow } from '@/components/molecules/list-row/list-row';
import { cn } from '@/lib/cn';

export type SyncIndicatorState = 'synced' | 'syncing' | 'pending' | 'offline' | 'error';

export interface SyncIndicatorItem {
  /** A second line, such as "Logged at 9:12", passed by the product in its language. */
  description?: string;
  /** A stable key for the item, such as the id of the log in the outbox. */
  id: string;
  /** What is waiting to sync, such as "Water, +250 ml". */
  title: string;
}

export interface SyncIndicatorBaseProps {
  /** Extra classes for layout, such as a margin; never to restyle the indicator. */
  className?: string;
  /** The records that have not reached the server yet: their count, and the list of the panel. */
  items?: SyncIndicatorItem[];
  /**
   * The state in words, passed by the product in its language, such as "Synced" or "Offline, 2
   * records pending". It names the button, is shown next to the icon with `showLabel`, and is
   * announced politely when it changes.
   */
  label: string;
  /**
   * The BCP 47 locale that formats the pending count of the `pending` and `offline` states, such as
   * `es-CO`; the browser's by default.
   */
  locale?: string;
  /**
   * Shows `label` next to the icon, as the desktop header does; without it the button is the
   * 44 px icon alone, with the pending count next to the icon in the `pending` state. The `offline`
   * state shows its own words either way.
   */
  showLabel?: boolean;
  /**
   * Keeps the button in the `synced` state when no item waits. Without it the indicator draws
   * nothing then, and only its hidden live region stays to announce the change.
   */
  showWhenSynced?: boolean;
}

/** The panel the button opens, with the waiting records and the Retry and Review actions. */
export interface SyncIndicatorPanelProps {
  /** A sentence under the panel title that says what the state means and what to do. */
  description?: string;
  /** The text of the panel when no item waits, such as "Everything is up to date." */
  emptyLabel: string;
  /** Without a panel only: runs when the button is pressed. */
  onOpen?: never;
  /** Runs when the panel opens or closes; pair it with `open` to own the state. */
  onOpenChange?: (open: boolean) => void;
  /**
   * Runs when the panel opens, before the focus moves to its first control. Call
   * `event.preventDefault()` to leave the focus where it is.
   */
  onOpenAutoFocus?: (event: Event) => void;
  /** Runs when the person presses the Retry button of the panel. */
  onRetry?: () => void;
  /** Whether the panel is open, when the product owns the state, such as to close it after a retry. */
  open?: boolean;
  /** The title of the panel the button opens, which also names it, such as "Sync". */
  panelTitle: string;
  /** The label of the Retry button, shown in the panel in the `pending` and `error` states. */
  retryLabel: string;
}

/**
 * A plain trigger: the button opens the product's own sync screen, such as Settings › Sync, instead
 * of the panel, so none of the panel props apply.
 */
export interface SyncIndicatorTriggerProps {
  description?: never;
  emptyLabel?: never;
  /** Runs when the button is pressed, such as to open Settings › Sync; the indicator has no panel. */
  onOpen: () => void;
  onOpenAutoFocus?: never;
  onOpenChange?: never;
  onRetry?: never;
  onReview?: never;
  open?: never;
  panelTitle?: never;
  retryLabel?: never;
  reviewLabel?: never;
}

/** The `offline` state shows a short word next to its icon, so it needs that word. */
export type SyncIndicatorStateProps =
  | {
      /** The short word the `offline` state shows next to its icon, such as "Offline". */
      offlineLabel?: string;
      /**
       * `synced` when nothing waits, `syncing` while a request is in flight, `pending` when online
       * with records still waiting to be sent, `offline` when there is no connection, `error`
       * when a record failed and needs attention.
       */
      state?: Exclude<SyncIndicatorState, 'offline'>;
    }
  | {
      /**
       * The short word the `offline` state shows next to its icon and before the pending count,
       * such as "Offline"; `label` starts with it, so the name of the button holds what it shows.
       */
      offlineLabel: string;
      /** `offline` when there is no connection: the icon, `offlineLabel` and the pending count. */
      state: 'offline';
    };

/** The Review action of the panel needs its visible label when the product handles it. */
export type SyncIndicatorReviewProps =
  | {
      /** Runs when the person presses Review, such as to open Settings › Sync. */
      onReview?: never;
      /** The label of the Review button; only used with `onReview`. */
      reviewLabel?: string;
    }
  | {
      /**
       * Runs when the person presses the Review button of the panel, shown in the `pending`,
       * `offline` and `error` states, such as to open Settings › Sync with the sync report.
       */
      onReview: () => void;
      /** The label of the Review button, such as "Review"; required with `onReview`. */
      reviewLabel: string;
    };

export type SyncIndicatorProps = SyncIndicatorBaseProps &
  SyncIndicatorStateProps &
  ((SyncIndicatorPanelProps & SyncIndicatorReviewProps) | SyncIndicatorTriggerProps);

const states: Record<SyncIndicatorState, { icon: LucideIcon; tone: IconTone }> = {
  error: { icon: CircleAlert, tone: 'danger' },
  offline: { icon: CloudOff, tone: 'warning' },
  pending: { icon: CloudUpload, tone: 'warning' },
  synced: { icon: CloudCheck, tone: 'muted' },
  syncing: { icon: RefreshCw, tone: 'info' },
};

const textTones: Record<SyncIndicatorState, string> = {
  error: 'text-danger-text',
  offline: 'text-warning-text',
  pending: 'text-warning-text',
  synced: 'text-fg-muted',
  syncing: 'text-info-text',
};

/**
 * The sync status of the header: an icon for each state, coloured and shaped differently, that
 * opens a panel listing the records still waiting, with Retry and Review actions. It draws nothing
 * when everything is synced, unless `showWhenSynced`. With `onOpen` it is a plain button that opens
 * the product's own sync screen instead of the panel. Offline, it shows its word and the pending
 * count. The icon spins while a sync is in flight, and stops under reduced motion, where the label
 * alone says it. A polite live region announces each new label.
 */
export function SyncIndicator({
  className,
  description,
  emptyLabel,
  items = [],
  label,
  locale,
  offlineLabel,
  onOpen,
  onOpenAutoFocus,
  onOpenChange,
  onRetry,
  onReview,
  open,
  panelTitle,
  retryLabel,
  reviewLabel,
  showLabel = false,
  showWhenSynced = false,
  state = 'synced',
}: SyncIndicatorProps) {
  const [ownOpen, setOwnOpen] = useState(false);
  const { icon, tone } = states[state];
  const offline = state === 'offline';
  const showCount = (offline || (!showLabel && state === 'pending')) && items.length > 0;
  const count = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(items.length);
  const canRetry = state === 'pending' || state === 'error';
  const canReview = onReview !== undefined && (canRetry || offline);
  // An open panel stays until the person closes it, so the focus is not lost inside it.
  const hidden = state === 'synced' && items.length === 0 && !showWhenSynced && !(open ?? ownOpen);

  const button = (
    <button
      type="button"
      onClick={onOpen}
      aria-label={offline || showLabel ? undefined : label}
      className={cn(
        'inline-flex min-h-tap min-w-tap shrink-0 cursor-pointer items-center justify-center gap-inline rounded-control px-3 text-style-label transition-control hover:bg-surface-sunken active:bg-surface-sunken',
        textTones[state],
      )}
    >
      <Icon icon={icon} tone={tone} className={state === 'syncing' ? 'animate-sync' : undefined} />
      {offline ? (
        <span aria-hidden="true" className="whitespace-nowrap">
          {offlineLabel}
        </span>
      ) : (
        showLabel && <span className="whitespace-nowrap">{label}</span>
      )}
      {showCount && (
        <span aria-hidden="true" data-part="count" className="tabular-nums">
          {count}
        </span>
      )}
      {/* Offline shows a word and a count, so it is named by content to keep them in the name. */}
      {offline && <VisuallyHidden>{label}</VisuallyHidden>}
    </button>
  );

  return (
    <span data-state={state} className={cn('inline-flex', className)}>
      {!hidden && onOpen !== undefined && button}
      {!hidden && onOpen === undefined && (
        <Popover
          label={panelTitle}
          align="end"
          open={open}
          onOpenChange={(next) => {
            setOwnOpen(next);
            onOpenChange?.(next);
          }}
          onOpenAutoFocus={onOpenAutoFocus}
          trigger={button}
          className="w-72 max-w-full"
        >
          <div className="flex flex-col gap-stack">
            <div className="flex flex-col gap-1">
              <Text as="p" variant="label" className="font-(weight:--mk-font-weight-semibold)">
                {panelTitle}
              </Text>
              {description && (
                <Text as="p" variant="caption" tone="muted">
                  {description}
                </Text>
              )}
            </div>
            {items.length > 0 ? (
              <ul className="my-0 -mx-3 p-0">
                {items.map((item) => (
                  <ListRow
                    key={item.id}
                    as="li"
                    divider
                    icon={CloudUpload}
                    title={item.title}
                    description={item.description}
                  />
                ))}
              </ul>
            ) : (
              <Text as="p" variant="bodySm" tone="muted">
                {emptyLabel}
              </Text>
            )}
            {(canRetry || canReview) && (
              <div className="flex flex-wrap items-center justify-end gap-inline">
                {canReview && (
                  <Button variant="ghost" size="sm" onClick={onReview}>
                    {reviewLabel}
                  </Button>
                )}
                {canRetry && (
                  <Button variant="secondary" size="sm" icon={RefreshCw} onClick={onRetry}>
                    {retryLabel}
                  </Button>
                )}
              </div>
            )}
          </div>
        </Popover>
      )}
      <VisuallyHidden role="status">{label}</VisuallyHidden>
    </span>
  );
}
