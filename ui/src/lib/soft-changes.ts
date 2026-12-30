import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';

/** Where the new content comes from: 1 goes on, -1 goes back, 0 only fades. */
export type SoftDirection = -1 | 0 | 1;

const ENTER = 'soft-enter';
const RESIZE = 'soft-resize';
/** What answers on its own: a check or an icon that changes inside one must not blink. */
const CONTROL = 'a, button, input, label, select, svg, textarea, [role=radio], [role=tab]';

/** The motion tokens as they are now: under reduced motion every duration is 0 and only fades stay. */
function motionOf(element: Element) {
  const style = getComputedStyle(element);
  const read = (name: string) => style.getPropertyValue(name).trim();
  const move = Number.parseFloat(read('--mk-motion-duration-sheet')) || 0;
  return {
    duration: move || Number.parseFloat(read('--mk-motion-reduced-fade')) || 0,
    easing: read('--mk-motion-easing-standard') || 'linear',
    moves: move > 0,
  };
}

/** Browsers without the Web Animations API, and jsdom, change at once. */
const canAnimate = (element: Element) => typeof element.animate === 'function';

const running = (element: Element, id: string) =>
  element.getAnimations().filter((item) => item.id === id && item.playState === 'running');

/** Fades new content in, sliding from the side it comes from. */
export function enter(element: HTMLElement | null, direction: SoftDirection): void {
  if (!element || !canAnimate(element)) return;
  const { duration, easing, moves } = motionOf(element);
  if (duration === 0) return;
  for (const item of running(element, ENTER)) item.cancel();
  const from: Keyframe = { opacity: 0 };
  const to: Keyframe = { opacity: 1 };
  if (moves && direction !== 0) {
    from.transform = `translateX(calc(${String(direction)} * var(--mk-space-4)))`;
    to.transform = 'none';
  }
  element.animate([from, to], { duration, easing, id: ENTER });
}

/** Slides the content of `ref` in when `position` changes: forward from the end, back from the start. */
export function useSoftStep(ref: RefObject<HTMLElement | null>, position: number): void {
  const shown = useRef(position);
  useLayoutEffect(() => {
    const before = shown.current;
    if (before === position) return;
    shown.current = position;
    enter(ref.current, position > before ? 1 : -1);
  }, [position, ref]);
}

/** Runs `measure` with the card at the height it is going to, not the one it is passing through. */
export function atFinalHeight<Result>(card: Element | null, measure: () => Result): Result {
  const resizing = card && canAnimate(card) ? running(card, RESIZE) : [];
  const times = resizing.map((item) => item.currentTime);
  for (const item of resizing) item.currentTime = item.effect?.getComputedTiming().endTime ?? null;
  const result = measure();
  resizing.forEach((item, index) => {
    item.currentTime = times[index] ?? null;
  });
  return result;
}

/** Grows or shrinks the card from the height it had on screen to the one its content needs now. */
function resize(card: HTMLElement, body: HTMLElement, from: number): void {
  const to = atFinalHeight(card, () => card.offsetHeight);
  for (const item of [...running(card, RESIZE), ...running(body, RESIZE)]) item.cancel();
  const { duration, easing, moves } = motionOf(card);
  if (!moves || Math.abs(to - from) <= 1) return;
  const timing = { duration, easing, id: RESIZE };
  card.animate([{ height: `${String(from)}px` }, { height: `${String(to)}px` }], timing);
  // The scrollbar would flash while the card is still lower than its content.
  body.animate([{ overflow: 'hidden' }, { overflow: 'hidden' }], timing);
}

/**
 * Makes every change inside the body of a dialog soft: what appears fades in, and the card goes to
 * its new height instead of jumping. Render it inside the content, so it starts when the dialog
 * opens, and leave `cardRef` out when the card has a fixed height.
 */
export function SoftChanges({
  bodyRef,
  cardRef,
}: {
  bodyRef: RefObject<HTMLElement | null>;
  cardRef?: RefObject<HTMLElement | null>;
}): null {
  useEffect(() => {
    const body = bodyRef.current;
    const card = cardRef?.current;
    if (!body || !canAnimate(body)) return;
    let height = card?.offsetHeight ?? 0;
    const changes = new MutationObserver((records) => {
      const added = new Set<HTMLElement>();
      for (const { addedNodes } of records)
        for (const node of addedNodes)
          if (node instanceof HTMLElement && node.isConnected && body.contains(node))
            added.add(node);
      for (const element of added) {
        if (element.parentElement?.closest(CONTROL) || element.matches('svg')) continue;
        if (getComputedStyle(element).animationName !== 'none') continue;
        // Only the outermost change fades, and not inside a step that is already sliding in.
        let box: HTMLElement | null = element.parentElement;
        while (box && box !== body && !added.has(box) && running(box, ENTER).length === 0)
          box = box.parentElement;
        if (box === body && running(body, ENTER).length === 0) enter(element, 0);
      }
      if (card) resize(card, body, height);
    });
    changes.observe(body, {
      attributeFilter: ['data-off-part', 'data-state', 'hidden'],
      attributes: true,
      childList: true,
      subtree: true,
    });
    // Follows the height on screen, also half way through a change.
    const sizes = card ? new ResizeObserver(() => (height = card.offsetHeight)) : undefined;
    if (card) sizes?.observe(card);
    return () => {
      changes.disconnect();
      sizes?.disconnect();
    };
  }, [bodyRef, cardRef]);
  return null;
}

/** A picture of the card that fades out once the dialog is gone, out of reach of everyone. */
function pictureOf(element: HTMLElement): HTMLElement {
  const picture = element.cloneNode(true) as HTMLElement;
  // A copy does not keep what the person typed.
  const fields = element.querySelectorAll<HTMLInputElement>('input, textarea, select');
  picture.querySelectorAll<HTMLInputElement>('input, textarea, select').forEach((field, index) => {
    const source = fields[index];
    if (source && field.type !== 'file') field.value = source.value;
    field.removeAttribute('name');
  });
  for (const item of [
    picture,
    ...picture.querySelectorAll<HTMLElement>('[id], [class*=animate-]'),
  ]) {
    item.removeAttribute('id');
    item.style.animation = 'none';
  }
  picture.removeAttribute('role');
  picture.removeAttribute('aria-modal');
  picture.setAttribute('aria-hidden', 'true');
  picture.inert = true;
  picture.dataset.leaving = '';
  picture.style.pointerEvents = 'none';
  return picture;
}

/**
 * Fades a dialog out when it closes, whether the product sets `open` to false or stops drawing it.
 * Render it inside the content: what fades is a picture, so the dialog itself closes at once and
 * gives the focus back without waiting.
 */
export function SoftExit({
  cardRef,
  scrimRef,
}: {
  cardRef: RefObject<HTMLElement | null>;
  scrimRef: RefObject<HTMLElement | null>;
}): null {
  const drawn = useRef<{ card: HTMLElement | null; scrim: HTMLElement | null }>({
    card: null,
    scrim: null,
  });
  // The refs of the boxes around this one are set after its layout effect and gone at its cleanup.
  useEffect(() => {
    drawn.current = { card: cardRef.current, scrim: scrimRef.current };
  }, [cardRef, scrimRef]);
  // The cleanup of a layout effect runs while the dialog is still in the page, to copy it.
  useLayoutEffect(
    () => () => {
      const { card, scrim } = drawn.current;
      if (!card || !canAnimate(card)) return;
      const { duration, easing, moves } = motionOf(card);
      if (duration === 0) return;
      // A dialog leaves the way it came: a sheet goes down, a card shrinks a little.
      const away =
        getComputedStyle(card).animationName === 'sheet-in'
          ? 'translateY(var(--mk-space-4))'
          : 'scale(0.98)';
      const pictures = [scrim, card].flatMap((item) => (item ? [pictureOf(item)] : []));
      const last = pictures.at(-1);
      queueMicrotask(() => {
        // Strict mode runs this once with the dialog still open.
        if (card.isConnected) return;
        document.body.append(...pictures);
        for (const picture of pictures) {
          const goes = moves && picture === last;
          const leaving = picture.animate(
            [
              { opacity: 1, ...(goes ? { transform: 'none' } : {}) },
              { opacity: 0, ...(goes ? { transform: away } : {}) },
            ],
            { duration, easing, fill: 'forwards' },
          );
          const remove = () => picture.remove();
          leaving.finished.then(remove, remove);
        }
      });
    },
    [],
  );
  return null;
}
