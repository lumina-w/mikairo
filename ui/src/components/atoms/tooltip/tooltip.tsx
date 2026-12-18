import {
  cloneElement,
  type KeyboardEvent,
  type ReactElement,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { cn } from '@/lib/cn';

export type TooltipSide = 'top' | 'right' | 'bottom' | 'left';

export interface TooltipProps {
  /** The trigger: one focusable element, such as a disabled Button or an info icon. */
  children: ReactElement<{ 'aria-describedby'?: string }>;
  /** Classes for the wrapper, such as `w-full` around a full-width trigger. */
  className?: string;
  /** The text, passed by the product in its language. Keep it to one short sentence. */
  content: string;
  /** Shows the tooltip from the first render, for documentation previews. */
  defaultOpen?: boolean;
  /**
   * Links the tooltip to `children` with `aria-describedby`. Turn it off when the
   * focusable element sits deeper inside `children` and links `id` itself.
   */
  describeChild?: boolean;
  /** The tooltip's id, when the focusable element links it itself. */
  id?: string;
  /** Where the bubble sits; pick the side with room, away from the screen edge. */
  side?: TooltipSide;
}

// The padding bridges the gap to the trigger, so the pointer can move onto the text.
const topLayerClasses: Record<TooltipSide, string> = {
  bottom: 'fixed inset-auto m-0 overflow-visible border-0 bg-transparent p-0 pt-1',
  left: 'fixed inset-auto m-0 overflow-visible border-0 bg-transparent p-0 pr-1',
  right: 'fixed inset-auto m-0 overflow-visible border-0 bg-transparent p-0 pl-1',
  top: 'fixed inset-auto m-0 overflow-visible border-0 bg-transparent p-0 pb-1',
};

// Where the popover API is missing, the bubble stays inside the wrapper.
const inlineClasses: Record<TooltipSide, string> = {
  bottom: 'absolute left-1/2 top-full -translate-x-1/2 pt-1',
  left: 'absolute right-full top-1/2 -translate-y-1/2 pr-1',
  right: 'absolute left-full top-1/2 -translate-y-1/2 pl-1',
  top: 'absolute bottom-full left-1/2 -translate-x-1/2 pb-1',
};

type PopoverElement = HTMLElement & { showPopover?: () => void; hidePopover?: () => void };

const noSubscription = () => () => {};
const supportsPopover = () => typeof HTMLElement.prototype.showPopover === 'function';

/** Places the bubble, which lives in the top layer, next to its trigger. */
function place(bubble: HTMLElement, trigger: HTMLElement, side: TooltipSide) {
  const rect = trigger.getBoundingClientRect();
  const centerX = rect.left + rect.width / 2;
  const centerY = rect.top + rect.height / 2;
  const positions: Record<TooltipSide, [number, number, string]> = {
    bottom: [centerX, rect.bottom, 'translateX(-50%)'],
    left: [rect.left, centerY, 'translate(-100%, -50%)'],
    right: [rect.right, centerY, 'translateY(-50%)'],
    top: [centerX, rect.top, 'translate(-50%, -100%)'],
  };
  const [left, top, transform] = positions[side];
  bubble.style.left = `${left}px`;
  bubble.style.top = `${top}px`;
  bubble.style.transform = transform;
}

/**
 * A short text that describes its trigger. It opens on hover and on focus, stays open while
 * the pointer is over it, and closes with Escape (WCAG 1.4.13). The bubble is a manual popover,
 * so it shows in the top layer and no container with hidden overflow clips it.
 */
export function Tooltip({
  children,
  className,
  content,
  defaultOpen = false,
  describeChild = true,
  id,
  side = 'top',
}: TooltipProps) {
  const generatedId = useId();
  const tooltipId = id ?? generatedId;
  const [open, setOpen] = useState(defaultOpen);
  const wrapperRef = useRef<HTMLSpanElement>(null);
  const bubbleRef = useRef<PopoverElement>(null);
  const topLayer = useSyncExternalStore(noSubscription, supportsPopover, () => false);

  useLayoutEffect(() => {
    const bubble = bubbleRef.current;
    const trigger = wrapperRef.current;
    if (!topLayer || !open || !bubble || !trigger) return;
    bubble.showPopover?.();
    const update = () => place(bubble, trigger, side);
    update();
    window.addEventListener('scroll', update, true);
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update, true);
      window.removeEventListener('resize', update);
      if (bubble.isConnected) bubble.hidePopover?.();
    };
  }, [open, side, topLayer]);
  const describedBy = [children.props['aria-describedby'], tooltipId].filter(Boolean).join(' ');

  return (
    // The wrapper only listens to events that bubble from the trigger; the trigger stays the control.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <span
      ref={wrapperRef}
      className={cn('relative inline-flex', className)}
      onBlur={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onKeyDown={(event: KeyboardEvent) => {
        if (event.key === 'Escape') setOpen(false);
      }}
      onPointerEnter={() => setOpen(true)}
      onPointerLeave={() => setOpen(false)}
    >
      {describeChild ? cloneElement(children, { 'aria-describedby': describedBy }) : children}
      <span
        ref={bubbleRef}
        role="tooltip"
        id={tooltipId}
        hidden={!open}
        popover={topLayer ? 'manual' : undefined}
        data-side={side}
        className={cn(
          'z-(--mk-z-index-tooltip) w-max max-w-60',
          topLayer ? topLayerClasses[side] : inlineClasses[side],
        )}
      >
        <span className="block animate-fade-in rounded-sm bg-toast-bg px-2 py-1 text-style-caption text-toast-fg shadow-float">
          {content}
        </span>
      </span>
    </span>
  );
}
