import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { canAnimate, enter, motionOf, pictureOf } from '@/lib/soft-changes';

/** Something that keeps its identity while its place changes: a row, or a group with its rows. */
export interface SoftPiece {
  /** What shows in its place while it is hidden, such as the line of the closed group it is in. */
  cover?: Element | null | undefined;
  element: HTMLElement;
  /** The key of the piece that holds this one and takes it along when it moves. */
  inside?: string | undefined;
  /** Unique within the list, rows and groups together. */
  key: string;
}

/** The place of a box, from the corner of the list, so scrolling the page does not change it. */
interface Place {
  height: number;
  shown: boolean;
  width: number;
  x: number;
  y: number;
}

/** What is on its way to its place now, anywhere in the page. */
const sliding = new Map<Element, Animation>();

/** How far from its place an element is drawn now, by its own slide and those of what holds it. */
function offsetOf(element: Element) {
  const offset = { x: 0, y: 0 };
  for (const moving of sliding.keys()) {
    if (!moving.contains(element)) continue;
    const [, , , , x = 0, y = 0] = (
      getComputedStyle(moving).transform.match(/-?[\d.]+(e-?\d+)?/g) ?? []
    ).map(Number);
    offset.x += x;
    offset.y += y;
  }
  return offset;
}

/**
 * The box of an element in the place it is going to, not the one it is passing through: what a drag
 * compares the pointer with, so a row in the middle of a slide never counts twice.
 */
export function settledBox(element: Element): DOMRect {
  const box = element.getBoundingClientRect();
  if (sliding.size === 0) return box;
  const { x, y } = offsetOf(element);
  return new DOMRect(box.x - x, box.y - y, box.width, box.height);
}

function placeOf(element: Element, corner: DOMRect): Place {
  const { height, width, x, y } = settledBox(element);
  return { height, shown: height > 0, width, x: x - corner.x, y: y - corner.y };
}

function slide(element: HTMLElement, x: number, y: number) {
  const { duration, easing, moves } = motionOf(element);
  if (!moves || Math.hypot(x, y) < 1) return;
  const animation = element.animate(
    [{ transform: `translate(${String(x)}px, ${String(y)}px)` }, { transform: 'none' }],
    { duration, easing, id: 'soft-order' },
  );
  sliding.set(element, animation);
  const end = () => {
    if (sliding.get(element) === animation) sliding.delete(element);
  };
  animation.finished.then(end, end);
}

/** A picture of a piece that left the screen goes from where it was to what covers it, and fades. */
function goUnder(element: HTMLElement, cover: Element, from: Place, corner: DOMRect) {
  const { duration, easing, moves } = motionOf(cover);
  if (!moves) return;
  const to = placeOf(cover, corner);
  const picture = pictureOf(element);
  Object.assign(picture.style, {
    height: `${String(from.height)}px`,
    left: `${String(corner.x + from.x + window.scrollX)}px`,
    margin: '0',
    position: 'absolute',
    top: `${String(corner.y + from.y + window.scrollY)}px`,
    width: `${String(from.width)}px`,
  });
  document.body.append(picture);
  const away = `translate(${String(to.x - from.x)}px, ${String(to.y - from.y)}px)`;
  const leaving = picture.animate(
    [
      { opacity: 1, transform: 'none' },
      { opacity: 0, transform: away },
    ],
    { duration, easing, fill: 'forwards' },
  );
  const end = () => picture.remove();
  leaving.finished.then(end, end);
}

/**
 * Slides the rows and the groups of a list from where they were to where they go when `order`
 * changes, also half way through another slide, and only fades in what is new. The page changes at
 * once and the focus stays where it is: only the drawing is late. `order` is `undefined` for a list
 * that does not play. Under reduced motion nothing moves.
 */
export function useSoftOrder(
  boxRef: RefObject<HTMLElement | null>,
  order: string | undefined,
  piecesOf: (box: HTMLElement) => readonly SoftPiece[],
): void {
  const last = useRef<{ order: string | undefined; places: Map<string, Place & SoftPiece> }>({
    order,
    places: new Map(),
  });
  const read = useRef<() => void>(() => undefined);
  const on = order !== undefined;

  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!on || !box || !canAnimate(box)) return;
    const measure = () => {
      const corner = box.getBoundingClientRect();
      const pieces = piecesOf(box).map((piece) => ({
        ...piece,
        ...placeOf(piece.element, corner),
      }));
      return { corner, places: new Map(pieces.map((piece) => [piece.key, piece])) };
    };
    read.current = () => (last.current.places = measure().places);
    const before = last.current;
    // Read before the slides of the last change stop, so each one goes on from where it is.
    const { corner, places } = measure();
    last.current = { order, places };
    if (before.order === order || before.places.size === 0) return;
    const moved = new Map<string, { x: number; y: number }>();
    for (const [key, { element, shown, x, y }] of places) {
      const was = before.places.get(key);
      if (!was?.shown || !shown) continue;
      const offset = offsetOf(was.element);
      moved.set(key, { x: was.x + offset.x - x, y: was.y + offset.y - y });
      if (was.element !== element) sliding.delete(was.element);
    }
    for (const { element } of places.values()) {
      sliding.get(element)?.cancel();
      sliding.delete(element);
    }
    for (const [key, { cover, element, inside, shown }] of places) {
      const was = before.places.get(key);
      const by = moved.get(key);
      if (by) {
        // What holds it slides too, and takes it along.
        const held = (inside !== undefined && moved.get(inside)) || { x: 0, y: 0 };
        slide(element, by.x - held.x, by.y - held.y);
      } else if (shown) {
        // A new row fades in, unless its whole group is new and fades with it.
        if (inside === undefined || before.places.has(inside)) enter(element, 0);
      } else if (was?.shown && cover) goUnder(element, cover, was, corner);
    }
  });

  // What opens, closes or wraps inside the list moves its rows without drawing it again.
  useEffect(() => {
    const box = boxRef.current;
    if (!on || !box || typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(() => read.current());
    sizes.observe(box);
    return () => sizes.disconnect();
  }, [boxRef, on]);
}
