import { type RefObject, useEffect, useState } from 'react';

/**
 * Whether a scroll container has to take the focus itself: it overflows and holds nothing a
 * keyboard can reach, so without a `tabIndex` it could not be scrolled (WCAG 2.1.1). When a box
 * inside it takes the focus in its place, `contentRef` is that box.
 */
export function useKeyboardScroll(
  ref: RefObject<HTMLElement | null>,
  contentRef: RefObject<HTMLElement | null> = ref,
): boolean {
  const [needsFocus, setNeedsFocus] = useState(false);
  useEffect(() => {
    const body = ref.current;
    if (!body) return;
    const check = () =>
      setNeedsFocus(
        body.scrollHeight > body.clientHeight &&
          !(contentRef.current ?? body).querySelector(
            'a[href], button, input, select, textarea, [tabindex]',
          ),
      );
    check();
    const observer = new ResizeObserver(check);
    observer.observe(body);
    for (const child of body.children) observer.observe(child);
    return () => observer.disconnect();
  });
  return needsFocus;
}
