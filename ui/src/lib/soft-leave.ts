import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react';
import { canAnimate, motionOf, pictureOf, scrollsOf } from '@/lib/soft-changes';

/** Where what floats goes as it leaves, and how long it takes; under reduced motion it only fades. */
export interface SoftLeaveMotion {
  /** How far, in px, a finger already took the panel down, which it goes on from. */
  dragged?: number;
  /** `sheet` for a panel, `micro` for a bubble. */
  duration: 'micro' | 'sheet';
  /** The CSS translation it ends in; left out, it only fades. */
  to?: string;
}

const LEAVING = 'data-leaving';

/** The live contents already copied in this commit, since a Radix tooltip renders its children twice. */
const copied = new WeakSet<HTMLElement>();

/**
 * Copies what floats, its layer and its Radix wrapper included, so the copy stays in its place and
 * scrolls like the panel did. It is inert and hidden: nobody presses, focuses or hears it.
 */
function copyOf(content: HTMLElement) {
  const wrapper = content.closest<HTMLElement>('[data-radix-popper-content-wrapper]');
  const layer = wrapper?.parentElement;
  if (!wrapper || !layer) return undefined;
  const root = layer.cloneNode(false) as HTMLElement;
  root.removeAttribute('data-floating-layer');
  root.removeAttribute('data-tooltip-layer');
  root.setAttribute(LEAVING, '');
  // The scrim of a sheet is there already, so its copy does not fade in again, and it takes no press.
  for (const name of [...root.classList])
    if (/before:(animate-|pointer-events-)/.test(name)) root.classList.remove(name);
  root.inert = true;
  const copy = pictureOf(wrapper);
  root.append(copy);
  const path: number[] = [];
  for (let node: Element = content; node !== wrapper; node = node.parentElement!)
    path.unshift([...node.parentElement!.children].indexOf(node));
  const panel = path.reduce<Element>((node, index) => node.children[index]!, copy) as HTMLElement;
  panel.removeAttribute('data-tooltip-content');
  for (const item of copy.querySelectorAll('[role=dialog], [role=tooltip]')) item.removeAttribute('role');
  const scrolls = scrollsOf(wrapper);
  const place = () => {
    document.body.append(root);
    const inside = copy.querySelectorAll('*');
    for (const { index, scrollLeft: left, scrollTop: top } of scrolls)
      inside[index]?.scrollTo({ top, left, behavior: 'instant' });
  };
  return { panel, place, root, wrapper: copy };
}

/**
 * Plays the way out of a Popover panel or a Tooltip bubble on a copy, once the real one is gone: the
 * state, the focus and the page under it change at once, as without it. Rendered inside the Radix
 * content. `copyRef` keeps the copy, so the same panel opened again half way takes its place.
 */
export function SoftLeave({
  contentRef,
  copyRef,
  motionFor,
}: {
  contentRef: RefObject<HTMLElement | null>;
  copyRef: RefObject<HTMLElement | null>;
  /** Read as the content leaves and once it is gone; `undefined` when it goes at once. */
  motionFor: (content: HTMLElement) => SoftLeaveMotion | undefined;
}): null {
  const drawn = useRef<HTMLElement | null>(null);
  const read = useRef(motionFor);
  useEffect(() => {
    // The ref of the box around this one is set after its layout effect and gone at its cleanup.
    drawn.current = contentRef.current;
    read.current = motionFor;
  });
  useLayoutEffect(() => {
    copyRef.current?.remove();
    copyRef.current = null;
    return () => {
      const content = drawn.current;
      if (!content?.isConnected || !canAnimate(content) || copied.has(content)) return;
      const motion = read.current(content);
      if (!motion) return;
      const { duration, easing, moves } = motionOf(content, motion.duration);
      if (duration === 0) return;
      const now = getComputedStyle(content);
      const from = motion.dragged ? `translateY(${String(motion.dragged)}px)` : now.transform;
      const opacity = now.opacity;
      const copy = copyOf(content);
      if (!copy) return;
      copied.add(content);
      queueMicrotask(() => {
        copied.delete(content);
        // Strict mode runs this once with the panel still open.
        if (content.isConnected) return;
        // Another bubble may have opened in the same commit.
        if (!read.current(content)) return;
        copy.place();
        copyRef.current = copy.root;
        const options = { duration, easing, fill: 'forwards' } as const;
        if (moves && motion.to) copy.panel.animate([{ transform: from }, { transform: motion.to }], options);
        // The wrapper fades, with the scrim of a sheet, which is drawn on it.
        const leaving = copy.wrapper.animate([{ opacity }, { opacity: 0 }], options);
        const remove = () => {
          copy.root.remove();
          if (copyRef.current === copy.root) copyRef.current = null;
        };
        leaving.finished.then(remove, remove);
      });
    };
  }, [copyRef]);
  return null;
}
