import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';
import { type Ref, useEffect, useId, useRef } from 'react';
import { Button } from '@/components/atoms/button/button';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Text } from '@/components/atoms/text/text';
import { VisuallyHidden } from '@/components/atoms/visually-hidden/visually-hidden';
import { cn } from '@/lib/cn';

/** The button back to the period that holds today; both texts come together or not at all. */
export type PeriodNavigatorCurrentProps =
  | {
      /**
       * The visible text of the button back to the period that holds today, such as "Go to this
       * week". Pass it only while another period shows; leave it out on the current one.
       */
      currentLabel: string;
      /** Called when the person asks for the current period. */
      onCurrent: () => void;
    }
  | { currentLabel?: never; onCurrent?: never };

export type PeriodNavigatorProps = PeriodNavigatorCurrentProps & {
  /** Says what the buttons move through, such as "Week"; names the group. */
  'aria-label': string;
  /** Extra classes for layout, such as a margin; never to restyle the component. */
  className?: string;
  /** A second line under the label, such as the dates "Nov 9 to 15", formatted by the product. */
  description?: string;
  /**
   * The period shown, such as "Week 46", "November 2026" or "Q4 2026", formatted by the product
   * with its locale. Announced politely each time it changes.
   */
  label: string;
  /** Names the next button, a chevron with no visible text, such as "Next week". */
  nextLabel: string;
  /**
   * Disables the next button and says why in its tooltip, such as "Goals can be set up to next
   * week". Leave it out while a later period can be shown.
   */
  nextDisabledReason?: string;
  /**
   * Marks the next button with a dot that says a later period holds something unread, such as a
   * report; this text, such as "Unread reports", describes the button. Ignored while the next
   * button is disabled.
   */
  nextUnreadLabel?: string;
  /** Called when the person asks for the next period. */
  onNext: () => void;
  /** Called when the person asks for the previous period. */
  onPrevious: () => void;
  /**
   * Disables the previous button and says why in its tooltip, such as "Your history starts this
   * week". Leave it out while an earlier period can be shown.
   */
  previousDisabledReason?: string;
  /**
   * Marks the previous button with a dot that says an earlier period holds something unread, such
   * as a report; this text, such as "Unread reports", describes the button. Ignored while the
   * previous button is disabled.
   */
  previousUnreadLabel?: string;
  /** Names the previous button, a chevron with no visible text, such as "Previous week". */
  previousLabel: string;
};

interface EdgeButtonProps {
  disabledReason?: string;
  icon: LucideIcon;
  label: string;
  onPress: () => void;
  ref?: Ref<HTMLButtonElement>;
  unreadLabel?: string;
}

/** A previous or next button, with the unread dot over its top end corner. */
function EdgeButton({ disabledReason, icon, label, onPress, ref, unreadLabel }: EdgeButtonProps) {
  const unreadId = useId();
  // A disabled edge leads to no period, so it has nothing unread to point at.
  const unread = unreadLabel !== undefined && !disabledReason;
  const disabledProps = disabledReason ? { disabled: true as const, disabledReason } : {};
  return (
    <span className="relative inline-flex">
      <IconButton
        {...disabledProps}
        ref={ref}
        variant="secondary"
        icon={icon}
        aria-label={label}
        aria-describedby={unread ? unreadId : undefined}
        // The chevrons point along the reading direction, so they mirror in a right-to-left page.
        className="rtl:[&_svg]:-scale-x-100"
        onClick={onPress}
      />
      {unread && (
        // Hidden from the reading order: the button reads the label as its description.
        <span
          id={unreadId}
          aria-hidden="true"
          className="pointer-events-none absolute -end-1 -top-1 inline-flex"
        >
          <span
            aria-hidden="true"
            data-part="dot"
            className="size-(--mk-size-indicator-dot) rounded-full bg-action shadow-(--mk-shadow-marker)"
          />
          <VisuallyHidden>{unreadLabel}</VisuallyHidden>
        </span>
      )}
    </span>
  );
}

/**
 * A named group that moves through periods: the previous button, the period label in a polite
 * live region, the next button and, away from the current period, a button back to it. The
 * product formats every text and decides which period comes next; an edge it cannot pass leaves
 * its button focusable and says why, and an edge with something unread carries a dot.
 */
export function PeriodNavigator({
  'aria-label': ariaLabel,
  className,
  currentLabel,
  description,
  label,
  nextDisabledReason,
  nextLabel,
  nextUnreadLabel,
  onCurrent,
  onNext,
  onPrevious,
  previousDisabledReason,
  previousLabel,
  previousUnreadLabel,
}: PeriodNavigatorProps) {
  const groupRef = useRef<HTMLDivElement>(null);
  const previousRef = useRef<HTMLButtonElement>(null);
  const currentHadFocus = useRef(false);
  const hasCurrent = currentLabel !== undefined;

  // The current button goes away once the current period shows: the focus it had moves to the
  // previous button instead of falling back to the page.
  useEffect(() => {
    if (hasCurrent || !currentHadFocus.current) return;
    currentHadFocus.current = false;
    const active = groupRef.current?.ownerDocument.activeElement;
    if (!active || active === active.ownerDocument.body) previousRef.current?.focus();
  }, [hasCurrent]);

  return (
    <div
      ref={groupRef}
      role="group"
      aria-label={ariaLabel}
      className={cn('flex flex-wrap items-center gap-x-inline gap-y-2', className)}
    >
      <div className="flex items-center gap-1">
        <EdgeButton
          ref={previousRef}
          icon={ChevronLeft}
          label={previousLabel}
          disabledReason={previousDisabledReason}
          unreadLabel={previousUnreadLabel}
          onPress={onPrevious}
        />
        <div
          aria-live="polite"
          aria-atomic="true"
          className="flex min-w-33 flex-col items-center px-1 text-center"
        >
          <Text
            as="span"
            variant="label"
            className="font-(weight:--mk-font-weight-semibold) tabular-nums"
          >
            {label}
          </Text>
          {description && (
            <Text as="span" variant="caption" tone="muted" className="tabular-nums">
              {description}
            </Text>
          )}
        </div>
        <EdgeButton
          icon={ChevronRight}
          label={nextLabel}
          disabledReason={nextDisabledReason}
          unreadLabel={nextUnreadLabel}
          onPress={onNext}
        />
      </div>
      {hasCurrent && (
        <Button
          variant="ghost"
          size="sm"
          onClick={onCurrent}
          onFocus={() => {
            currentHadFocus.current = true;
          }}
          // Focus moving to another control clears the mark; the button's own removal does not.
          onBlur={(event) => {
            if (event.relatedTarget) currentHadFocus.current = false;
          }}
        >
          {currentLabel}
        </Button>
      )}
    </div>
  );
}
