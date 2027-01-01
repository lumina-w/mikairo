import {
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
import { PartsContext } from '@/lib/parts-words';
import { atFinalHeight, enter } from '@/lib/soft-changes';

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
/** Shows in every part, such as the tabs of the content; another value starts on the first part. */
const EVERY = 'data-every-part';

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
  return rows.flatMap((row, index) => {
    const [only, ...others] = row.elements;
    // A heading goes in the same part as what follows it, so it takes some of its room.
    const before = rows[index - 1];
    const room = before?.heading ? limit - (row.top - before.top) : limit;
    const fixed = only?.querySelector(`[${EVERY}]`);
    if (
      !only ||
      others.length > 0 ||
      (row.bottom - row.top <= room && !fixed) ||
      only.matches(WHOLE)
    )
      return [row];
    const inside = rowsOf(only, room);
    return inside.length > 0 ? inside : [row];
  });
}

/** What an element takes in every part: its height and the gap of its box. */
function spaceOf(element: HTMLElement): number {
  const { height } = element.getBoundingClientRect();
  const gap = element.parentElement && getComputedStyle(element.parentElement).rowGap;
  return height + (Number.parseFloat(gap ?? '') || 0);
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

/** Slides another part in; what every part keeps, such as the tabs, stays still. */
function slidePart(body: HTMLElement | null, direction: -1 | 1): void {
  const fixed = body?.querySelector<HTMLElement>(`[${EVERY}]`);
  if (!fixed) {
    enter(body, direction);
    return;
  }
  for (let box = fixed; box !== body && box.parentElement; box = box.parentElement)
    for (const item of box.parentElement.children)
      if (item !== box && item instanceof HTMLElement && getComputedStyle(item).display !== 'none')
        enter(item, direction);
}

/**
 * Splits the content of a dialog in parts when it does not fit, by hiding the rows of the other
 * ones. Returns the Pagination to draw under the body, or null when everything fits. Another `step`,
 * or another first element, starts on its first part. `cardRef` is the box SoftChanges resizes, when
 * it is not the parent of the body, so nothing is measured at a height it is only passing through.
 */
export function useFitParts(
  ref: RefObject<HTMLElement | null>,
  step?: string,
  cardRef?: RefObject<HTMLElement | null>,
): ReactNode {
  const words = useContext(PartsContext);
  const enabled = words !== undefined;
  const [count, setCount] = useState(1);
  const [page, setPage] = useState(1);
  const pageRef = useRef(1);
  const moved = useRef(false);
  const content = useRef<Element | null>(null);
  const shownStep = useRef(step);
  const shownFixed = useRef<string | null>(null);
  const mistakes = useRef<ReadonlySet<Element> | null>(null);

  const measure = useCallback(() => {
    const body = ref.current;
    if (!body || !enabled) return;
    const pager = body.parentElement?.querySelector<HTMLElement>(':scope > [data-part=parts]');
    const show = (element: Element) => element.removeAttribute(OFF);
    // Other content, such as a detail that turns into its form, starts on its first part.
    const fixed = body.querySelector<HTMLElement>(`[${EVERY}]`);
    const fixedValue = fixed?.getAttribute(EVERY) ?? null;
    if (
      content.current !== body.firstElementChild ||
      shownStep.current !== step ||
      shownFixed.current !== fixedValue
    )
      pageRef.current = 1;
    const before = pageRef.current;
    content.current = body.firstElementChild;
    shownStep.current = step;
    shownFixed.current = fixedValue;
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
    const every = fixed ? spaceOf(fixed) : 0;
    const room = (limit - padding) * scale - every;
    const below = fixed?.getBoundingClientRect().bottom ?? Infinity;
    const rows = rowsOf(body, room)
      .filter((row) => !fixed || !row.elements.includes(fixed))
      // What is under it moves up by its height, so its place counts once in every part.
      .map((row) =>
        row.top >= below - 1 ? { ...row, bottom: row.bottom - every, top: row.top - every } : row,
      );
    const parts = partsOf(rows, room);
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
        while (
          box &&
          box !== body &&
          !box.contains(fixed) &&
          ![...shown].some((item) => box?.contains(item))
        ) {
          box.setAttribute(OFF, '');
          box = box.parentElement;
        }
      }
    // Every part is as tall, so the buttons under them never move.
    if (parts.length > 1) body.style.minHeight = `${String(limit)}px`;
    pageRef.current = next;
    setCount(parts.length);
    setPage(next);
    // The Pagination sets the page before it asks for the layout, so it slides on its own.
    if (next !== before) slidePart(body, next > before ? 1 : -1);
  }, [enabled, ref, step]);

  const layout = useCallback(() => {
    atFinalHeight(cardRef?.current ?? ref.current?.parentElement ?? null, measure);
  }, [cardRef, measure, ref]);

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
      attributeFilter: ['aria-invalid', EVERY],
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
          slidePart(ref.current, next > page ? 1 : -1);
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
