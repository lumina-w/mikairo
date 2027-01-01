import { Info } from 'lucide-react';
import {
  type ReactElement,
  type ReactNode,
  useCallback,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { IconButton } from '@/components/atoms/icon-button/icon-button';
import { Popover } from '@/components/atoms/popover/popover';
import { useKeyboardScroll } from '@/lib/use-keyboard-scroll';

/** 480, 640, 720 and 960 px; on a phone every one is a sheet as wide as the screen. */
export type InfoPopoverWidth = 'sm' | 'lg' | 'xl' | '2xl';

/** An explanation an info button opens in a Popover, both named by `label`. */
export interface InfoPopoverProps {
  /** The explanation, such as how each share is worked out. */
  content: ReactNode;
  /** Names the button and its panel, such as "How the week is worked out". */
  label: string;
  /**
   * The width of the panel, chosen so its content fits without scrolling: `sm`, the standard of
   * every explanation in words, `lg` for a short table, `xl` for a table of several rows, `2xl` for
   * one of five columns.
   */
  width?: InfoPopoverWidth;
}

const widthClasses: Record<InfoPopoverWidth, string> = {
  '2xl': 'w-(--mk-size-popover-wide)',
  lg: 'w-(--mk-size-dialog-lg)',
  sm: 'w-(--mk-size-dialog-md)',
  xl: 'w-(--mk-size-dialog-xl)',
};

/** The space the Popover leaves to its trigger and to the edges of the screen, in px. */
const GAP = 4;
const EDGE = 8;

/** How far from its button a panel goes when it fits neither under it nor over it. */
interface Shift {
  left: number;
  top: number;
}

const rectAt = (x: number, y: number) =>
  ({ bottom: y, height: 0, left: x, right: x, top: y, width: 0, x, y }) as DOMRect;

/** Where a panel of this size goes beside its button, or nothing when it fits under or over it. */
export function shiftBeside(
  button: Pick<DOMRect, 'bottom' | 'left' | 'right' | 'top'>,
  panel: { height: number; width: number },
  screen: { height: number; width: number },
): Shift | undefined {
  const last = screen.height - EDGE;
  if (button.bottom + GAP + panel.height <= last || panel.height + GAP + EDGE <= button.top)
    return undefined;
  const after = button.right + GAP;
  const before = button.left - GAP - panel.width;
  const left =
    after + panel.width <= screen.width - EDGE
      ? after
      : before >= EDGE
        ? before
        : Math.max(EDGE, screen.width - EDGE - panel.width);
  return {
    left: left - button.left,
    top: Math.max(EDGE, last - panel.height) - GAP - button.top,
  };
}

/**
 * Tells the size its panel needs when it opens and each time its content changes. Content that still
 * scrolls, as on a phone, and holds no control takes the focus, so the keyboard can scroll it.
 */
function Measured({
  children,
  label,
  onSize,
}: {
  children: ReactNode;
  label: string;
  onSize: (panel: HTMLElement | null) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const content = ref.current;
    const panel = content?.closest<HTMLElement>('[role=dialog]');
    if (!content || !panel) return;
    panelRef.current = panel;
    onSize(panel);
    const sizes =
      typeof ResizeObserver === 'function' ? new ResizeObserver(() => onSize(panel)) : undefined;
    sizes?.observe(content);
    return () => {
      sizes?.disconnect();
      onSize(null);
    };
  }, [onSize]);
  const scrollable = useKeyboardScroll(panelRef, ref);
  return (
    <div
      ref={ref}
      {...(scrollable ? { 'aria-label': label, role: 'region', tabIndex: 0 } : {})}
      className="rounded-control break-words focus-visible:outline-(length:--mk-border-width-focus) focus-visible:outline-action focus-visible:outline-solid"
    >
      {children}
    </div>
  );
}

/**
 * The info button in the corner of a card, with its explanation in a Popover. Another `trigger`,
 * one button that carries its own name, takes the place of the info button. A panel taller than
 * the room under and over its button sits beside it instead, so it shows whole.
 */
export function InfoPopover({
  content,
  label,
  trigger = <IconButton type="button" icon={Info} aria-label={label} />,
  width = 'sm',
}: InfoPopoverProps & { trigger?: ReactElement }) {
  const probe = useRef<HTMLSpanElement>(null);
  const shift = useRef<Shift | undefined>(undefined);
  const [, redraw] = useState(0);

  const buttonRect = useCallback(() => {
    let button = probe.current?.nextElementSibling;
    while (button && !button.matches('[aria-haspopup=dialog]')) button = button.nextElementSibling;
    return button?.getBoundingClientRect() ?? rectAt(0, 0);
  }, []);
  // The Popover only asks its anchor where it is, so this one can answer beside the button.
  const anchorAt = useCallback(
    (by?: Shift) => {
      const place = () => {
        const button = buttonRect();
        return by ? rectAt(button.left + by.left, button.top + by.top) : button;
      };
      return { getBoundingClientRect: place } as HTMLElement;
    },
    [buttonRect],
  );
  const anchor = useRef<HTMLElement | null>(null);
  anchor.current ??= anchorAt();

  const onSize = useCallback(
    (panel: HTMLElement | null) => {
      if (!panel || panel.dataset.sheet !== undefined) {
        shift.current = undefined;
        anchor.current = anchorAt();
        return;
      }
      const button = buttonRect();
      // One more pixel for the fractions that the height of the content leaves out.
      const height = panel.scrollHeight + panel.offsetHeight - panel.clientHeight + 1;
      const before = shift.current;
      const screen = { height: window.innerHeight, width: window.innerWidth };
      let next = shiftBeside(button, { height, width: panel.offsetWidth }, screen);
      if (before) {
        // Already beside the button: it only goes up when the new content needs it.
        const top = Math.max(EDGE, screen.height - EDGE - height) - GAP - button.top;
        next = { left: before.left, top: Math.min(before.top, top) };
      }
      if (next?.left === before?.left && next?.top === before?.top) return;
      shift.current = next;
      anchor.current = anchorAt(next);
      redraw((count) => count + 1);
    },
    [anchorAt, buttonRect],
  );

  return (
    <>
      <span ref={probe} hidden />
      <Popover label={label} anchorRef={anchor} className={widthClasses[width]} trigger={trigger}>
        <Measured label={label} onSize={onSize}>
          {content}
        </Measured>
      </Popover>
    </>
  );
}
