import {
  createContext,
  type ReactNode,
  type RefObject,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Pagination } from '@/components/molecules/pagination/pagination';

/** The words of the parts, passed once by the product in its language. */
export interface PartsWords {
  /** Why the previous button is disabled on the first part. */
  firstPageReason: string;
  /** Why the next button is disabled on the last part. */
  lastPageReason: string;
  /** Names the parts, such as "Parts of the window". */
  name: string;
  /** Names the next button, such as "Next part". */
  nextLabel: string;
  /** Names the button of a part from its number, such as "Part 2". */
  pageLabel: (page: number) => string;
  /** Names the previous button, such as "Previous part". */
  previousLabel: string;
  /** Where the person is, such as "Part 1 of 2". */
  status: (page: number, count: number) => string;
}

const PartsContext = createContext<PartsWords | undefined>(undefined);

/**
 * With it, every Dialog and BottomSheet, and those built on them, shows content that does not fit
 * in parts with a Pagination under them instead of scrolling. Without it they scroll.
 */
export function PartsProvider({ children, words }: { children: ReactNode; words: PartsWords }) {
  return <PartsContext value={words}>{children}</PartsContext>;
}

/** One row of the content: what sits side by side goes together. */
interface Row {
  bottom: number;
  elements: HTMLElement[];
  /** A heading stays with what follows it. */
  heading: boolean;
  top: number;
}

/** What never splits: a control, a picture, a table, or a group of controls side by side. */
const WHOLE = 'a, button, input, textarea, select, label, table, img, svg, canvas, video, p';
const OFF = 'data-off-part';

const isHeading = (element: HTMLElement) =>
  element.matches('h1, h2, h3, h4, h5, h6, legend') ||
  (element.querySelector('h1, h2, h3, h4, h5, h6') !== null &&
    element.querySelector('p, li, dl, a, button, input, textarea, [role]') === null);

/** The rows of a box, going into the ones taller than a part. */
function rowsOf(box: Element, limit: number): Row[] {
  const rows: Row[] = [];
  for (const child of box.children) {
    if (!(child instanceof HTMLElement)) continue;
    const { position } = getComputedStyle(child);
    const { bottom, height, top } = child.getBoundingClientRect();
    if (height === 0 || position === 'absolute' || position === 'fixed') continue;
    const last = rows.at(-1);
    if (last && top < last.bottom - 1) {
      last.elements.push(child);
      last.bottom = Math.max(last.bottom, bottom);
      last.heading = false;
    } else rows.push({ bottom, elements: [child], heading: isHeading(child), top });
  }
  return rows.flatMap((row) => {
    const [only, ...others] = row.elements;
    if (!only || others.length > 0 || row.bottom - row.top <= limit || only.matches(WHOLE))
      return [row];
    const inside = rowsOf(only, limit);
    return inside.length > 0 ? inside : [row];
  });
}

/** Groups the rows in parts no taller than the limit; a row taller than it takes one alone. */
export function partsOf(rows: readonly Omit<Row, 'elements'>[], limit: number): number[][] {
  const parts: number[][] = [];
  let top = 0;
  rows.forEach((row, index) => {
    const part = parts.at(-1);
    if (part && row.bottom - top <= limit) {
      part.push(index);
      return;
    }
    // A heading at the end of a part moves on with the row it belongs to.
    const carried: number[] = [];
    while (part && part.length > 1 && rows[part.at(-1) ?? -1]?.heading)
      carried.unshift(part.pop() ?? index);
    parts.push([...carried, index]);
    top = rows[carried[0] ?? index]?.top ?? row.top;
  });
  return parts;
}

/**
 * Splits the content of a dialog in parts when it does not fit, by hiding the rows of the other
 * ones. Returns the Pagination to draw under the body, or null when everything fits. Another `step`,
 * or another first element, starts on its first part.
 */
export function useFitParts(ref: RefObject<HTMLElement | null>, step?: string): ReactNode {
  const words = useContext(PartsContext);
  const enabled = words !== undefined;
  const [count, setCount] = useState(1);
  const [page, setPage] = useState(1);
  const pageRef = useRef(1);
  const moved = useRef(false);
  const content = useRef<Element | null>(null);
  const shownStep = useRef(step);
  const mistakes = useRef<ReadonlySet<Element> | null>(null);

  const layout = useCallback(() => {
    const body = ref.current;
    if (!body || !enabled) return;
    const pager = body.parentElement?.querySelector<HTMLElement>(':scope > [data-part=parts]');
    const show = (element: Element) => element.removeAttribute(OFF);
    // Other content, such as a detail that turns into its form, starts on its first part.
    if (content.current !== body.firstElementChild || shownStep.current !== step)
      pageRef.current = 1;
    content.current = body.firstElementChild;
    shownStep.current = step;
    // Everything shows for a moment, before the browser paints, to measure it.
    body.querySelectorAll(`[${OFF}]`).forEach(show);
    body.style.minHeight = '';
    if (pager) pager.style.display = 'none';
    const past = body.scrollHeight - body.clientHeight;
    if (past <= 1) {
      if (pager) pager.style.display = '';
      pageRef.current = 1;
      setCount(1);
      setPage(1);
      return;
    }
    const card = body.parentElement;
    const gap = card ? Number.parseFloat(getComputedStyle(card).rowGap) || 0 : 0;
    const tap = Number.parseFloat(getComputedStyle(body).getPropertyValue('--mk-size-tap')) || 44;
    const limit = body.clientHeight - tap - gap;
    const { paddingBlockEnd, paddingBlockStart } = getComputedStyle(body);
    const padding = Number.parseFloat(paddingBlockStart) + Number.parseFloat(paddingBlockEnd);
    // An animation can scale the card while it opens.
    const scale = body.offsetHeight ? body.getBoundingClientRect().height / body.offsetHeight : 1;
    const rows = rowsOf(body, (limit - padding) * scale);
    const parts = partsOf(rows, (limit - padding) * scale);
    if (pager) pager.style.display = '';
    const holds = (element: Element | null | undefined) =>
      element && body.contains(element)
        ? parts.findIndex((part) =>
            part.some((index) => rows[index]?.elements.some((row) => row.contains(element))),
          ) + 1
        : 0;
    // The part with the focus stays, unless the person just moved to another one.
    const wrong = [...body.querySelectorAll('[aria-invalid=true]')];
    // A save that finds a mistake in another part goes to it, unless one is on screen already.
    const found = wrong.some((field) => holds(field) === pageRef.current)
      ? undefined
      : wrong.find((field) => mistakes.current && !mistakes.current.has(field));
    mistakes.current = new Set(wrong);
    const kept = holds(found) || (moved.current ? 0 : holds(document.activeElement));
    moved.current = false;
    const next = Math.min(kept || pageRef.current, parts.length);
    const shown = new Set(parts[next - 1]?.flatMap((index) => rows[index]?.elements ?? []));
    for (const row of rows)
      for (const element of row.elements) if (!shown.has(element)) element.setAttribute(OFF, '');
    // A box left with nothing to show goes too, with its gap.
    for (const row of rows)
      for (const element of row.elements) {
        let box = element.parentElement;
        while (box && box !== body && ![...shown].some((item) => box?.contains(item))) {
          box.setAttribute(OFF, '');
          box = box.parentElement;
        }
      }
    // Every part is as tall, so the buttons under them never move.
    if (parts.length > 1) body.style.minHeight = `${String(limit)}px`;
    pageRef.current = next;
    setCount(parts.length);
    setPage(next);
  }, [enabled, ref, step]);

  useLayoutEffect(layout);

  useEffect(() => {
    const body = ref.current;
    if (!body || !enabled) return;
    const sizes = new ResizeObserver(layout);
    const watch = () => {
      sizes.disconnect();
      for (const child of body.children) sizes.observe(child);
    };
    watch();
    const changes = new MutationObserver((records) => {
      if (records.some(({ type }) => type === 'childList')) watch();
      layout();
    });
    changes.observe(body, {
      attributeFilter: ['aria-invalid'],
      attributes: true,
      childList: true,
      subtree: true,
    });
    window.addEventListener('resize', layout);
    return () => {
      sizes.disconnect();
      changes.disconnect();
      window.removeEventListener('resize', layout);
    };
  });
  if (!words || count <= 1) return null;
  return (
    <div data-part="parts" className="shrink-0">
      <Pagination
        label={words.name}
        page={page}
        pageCount={count}
        onPageChange={(next) => {
          pageRef.current = next;
          moved.current = true;
          layout();
        }}
        pageLabel={words.pageLabel}
        previousLabel={words.previousLabel}
        nextLabel={words.nextLabel}
        firstPageReason={words.firstPageReason}
        lastPageReason={words.lastPageReason}
        status={words.status(page, count)}
      />
    </div>
  );
}
