import { type RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';

/** Where the new content comes from: 1 goes on, -1 goes back, 0 only fades. */
export type SoftDirection = -1 | 0 | 1;

const ENTER = 'soft-enter';
const RESIZE = 'soft-resize';
/** What answers on its own: a check or an icon that changes inside one must not blink. */
const CONTROL = 'a, button, input, label, select, svg, textarea, [role=radio], [role=tab]';

/** The motion tokens as they are now: under reduced motion every duration is 0 and only fades stay. */
export function motionOf(element: Element, name: 'micro' | 'sheet' = 'sheet') {
  const style = getComputedStyle(element);
  const read = (token: string) => style.getPropertyValue(token).trim();
  const move = Number.parseFloat(read(`--mk-motion-duration-${name}`)) || 0;
  return {
    duration: move || Number.parseFloat(read('--mk-motion-reduced-fade')) || 0,
    easing: read('--mk-motion-easing-standard') || 'linear',
    moves: move > 0,
  };
}

/** Browsers without the Web Animations API, and jsdom, change at once. */
export const canAnimate = (element: Element) => typeof element.animate === 'function';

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

const FOLD = 'soft-fold';

/** The two ends of a box that goes from one height to another, clipped, with its padding. */
function foldFrames(box: HTMLElement, from: number, to: number): Keyframe[] {
  const { paddingBlockEnd, paddingBlockStart } = getComputedStyle(box);
  const at = (height: number): Keyframe => ({
    height: `${String(height)}px`,
    opacity: height === 0 ? 0 : 1,
    overflow: 'clip',
    paddingBlockEnd: height === 0 ? 0 : paddingBlockEnd,
    paddingBlockStart: height === 0 ? 0 : paddingBlockStart,
  });
  return [at(from), at(to)];
}

/** Plays the height of a box from one value to another, clipped, with its padding when it closes. */
function fold(box: HTMLElement, from: number, to: number): Animation | undefined {
  const { duration, easing, moves } = motionOf(box);
  if (!moves) return undefined;
  return box.animate(foldFrames(box, from, to), { duration, easing, id: FOLD });
}

/** Where a box is on its way, or `rest` when it is still; what was playing on it stops. */
function heightNow(box: HTMLElement, rest: number): number {
  const playing = running(box, FOLD);
  const height = playing.length > 0 ? box.offsetHeight : rest;
  for (const item of playing) item.cancel();
  return height;
}

/**
 * Opens and closes a panel that stays mounted with the `hidden` attribute: it unfolds to its height
 * and folds back before it goes. The attribute keeps its meaning at once for the code around it;
 * while the panel folds it is inert, so nobody reaches what is leaving.
 */
export function useSoftFold(panel: () => HTMLElement | null, open: boolean | undefined): void {
  const last = useRef(open);
  useLayoutEffect(() => {
    if (last.current === open) return;
    last.current = open;
    const box = panel();
    if (!box || !canAnimate(box)) return;
    box.hidden = false;
    box.inert = false;
    const from = heightNow(box, open ? 0 : box.offsetHeight);
    const folding = fold(box, from, open ? box.offsetHeight : 0);
    if (open) return;
    if (!folding) {
      box.hidden = true;
      return;
    }
    box.inert = true;
    folding.finished.then(
      () => {
        box.hidden = true;
        box.inert = false;
      },
      // Opened again half way.
      () => undefined,
    );
  });
}

/**
 * Plays the height of a box when `content` changes, such as an item that leaves a list for another
 * one, instead of a jump. What opens and closes inside it plays on its own.
 */
export function useSoftHeight(boxRef: RefObject<HTMLElement | null>, content: string): void {
  const height = useRef(0);
  useEffect(() => {
    const box = boxRef.current;
    if (!box || !canAnimate(box) || typeof ResizeObserver !== 'function') return;
    const sizes = new ResizeObserver(() => (height.current = box.offsetHeight));
    sizes.observe(box);
    return () => sizes.disconnect();
  }, [boxRef]);
  const played = useRef(content);
  useLayoutEffect(() => {
    if (played.current === content) return;
    played.current = content;
    const box = boxRef.current;
    if (!box || !canAnimate(box) || height.current === 0) return;
    const from = height.current;
    heightNow(box, 0);
    if (from !== box.offsetHeight) fold(box, from, box.offsetHeight);
  }, [boxRef, content]);
}

/**
 * Grows a box when more items join it and shrinks it before they leave. Returns whether the box
 * still has to draw everything: `full`, and also while it shrinks. `keep` is how many of its items,
 * each matched by `itemSelector`, stay.
 */
export function useSoftItems(
  boxRef: RefObject<HTMLElement | null>,
  full: boolean,
  { itemSelector, keep }: { itemSelector: string; keep: number },
): boolean {
  const [last, setLast] = useState(full);
  const [leaving, setLeaving] = useState(false);
  if (last !== full) {
    setLast(full);
    setLeaving(!full && typeof Element.prototype.animate === 'function');
  }
  const played = useRef(full);
  useLayoutEffect(() => {
    if (played.current === full) return;
    played.current = full;
    const box = boxRef.current;
    if (!box || !canAnimate(box)) return;
    const top = box.getBoundingClientRect().top;
    const kept = Math.max(
      0,
      ...[...box.querySelectorAll(itemSelector)]
        .slice(0, keep)
        .map((item) => item.getBoundingClientRect().bottom - top),
    );
    const from = heightNow(box, full ? kept : box.offsetHeight);
    const folding = fold(box, from, full ? box.offsetHeight : kept);
    if (full) return;
    const end = () => setLeaving(false);
    if (folding) folding.finished.then(end, () => undefined);
    else end();
  }, [boxRef, full, itemSelector, keep]);
  return full || leaving;
}

export interface SoftGroup {
  key: string;
  open: boolean;
}

/**
 * Unfolds the rows of a group of a table and folds them before they go. A row has no height of its
 * own to play, so each of its cells keeps its content in a `[data-fold]` box and those play
 * together; the group is the `[data-group]` around them. Returns the keys of the closed groups
 * still folding: the table draws their rows, inert, until they leave.
 */
export function useSoftRows(
  tableRef: RefObject<HTMLElement | null>,
  groups: readonly SoftGroup[],
): readonly string[] {
  const state = JSON.stringify(groups.map(({ key, open }) => [key, open]));
  const [last, setLast] = useState({ groups, state });
  const [leaving, setLeaving] = useState<readonly string[]>([]);
  if (last.state !== state) {
    const drawn = new Set([
      ...leaving,
      ...last.groups.filter(({ open }) => open).map(({ key }) => key),
    ]);
    setLast({ groups, state });
    setLeaving(
      typeof Element.prototype.animate === 'function'
        ? groups.filter(({ key, open }) => !open && drawn.has(key)).map(({ key }) => key)
        : [],
    );
  }
  const played = useRef(groups);
  useLayoutEffect(() => {
    const before = new Map(played.current.map(({ key, open }) => [key, open]));
    played.current = groups;
    const table = tableRef.current;
    if (!table || !canAnimate(table)) return;
    const { duration, easing, moves } = motionOf(table);
    const changed = groups.filter(({ key, open }) => before.has(key) && before.get(key) !== open);
    const left = (keys: readonly string[]) =>
      setLeaving((now) => now.filter((key) => !keys.includes(key)));
    const plays = changed.flatMap(({ key, open }) => {
      const group = [...table.querySelectorAll<HTMLElement>('[data-group]')].find(
        ({ dataset }) => dataset.group === key,
      );
      return [...(group?.querySelectorAll<HTMLElement>('[data-fold]') ?? [])].map((box) => ({
        box,
        from: open && running(box, FOLD).length === 0 ? 0 : box.offsetHeight,
        key,
        open,
      }));
    });
    // The one that finished keeps its last frame until its row goes, so it is stopped too.
    for (const { box } of plays)
      for (const item of box.getAnimations()) if (item.id === FOLD) item.cancel();
    if (!moves) {
      left(changed.map(({ key }) => key));
      if (duration > 0)
        for (const { box, open } of plays)
          if (open) box.animate([{ opacity: 0 }, { opacity: 1 }], { duration, easing, id: ENTER });
      return;
    }
    // Everything is measured before anything plays, so the page is laid out once.
    const frames = plays.map(({ box, from, open }) =>
      foldFrames(box, from, open ? box.offsetHeight : 0),
    );
    const folding = plays.map(({ box, key, open }, index) => ({
      key,
      play: box.animate(frames[index] ?? [], {
        duration,
        easing,
        fill: open ? 'none' : 'forwards',
        id: FOLD,
      }),
    }));
    for (const { key, open } of changed) {
      if (open) continue;
      const own = folding.filter((item) => item.key === key).map(({ play }) => play.finished);
      Promise.all(own).then(
        () => left([key]),
        // Opened again half way.
        () => undefined,
      );
    }
    // Only what opens or closes plays; the groups are a new list on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, tableRef]);
  return leaving;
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

/** What is scrolled inside a box, by its place in it: a copy of the box starts at its top. */
export const scrollsOf = (element: HTMLElement) =>
  [...element.querySelectorAll('*')].flatMap(({ scrollLeft, scrollTop }, index) =>
    scrollLeft || scrollTop ? [{ index, scrollLeft, scrollTop }] : [],
  );

/** A picture of the card that fades out once the dialog is gone, out of reach of everyone. */
export function pictureOf(element: HTMLElement): HTMLElement {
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
      const scrolls = scrollsOf(card);
      queueMicrotask(() => {
        // Strict mode runs this once with the dialog still open.
        if (card.isConnected) return;
        document.body.append(...pictures);
        const inside = last?.querySelectorAll('*');
        for (const { index, scrollLeft, scrollTop } of scrolls)
          Object.assign(inside?.[index] ?? {}, { scrollLeft, scrollTop });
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
