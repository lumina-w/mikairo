import { useEffect, useRef, useState } from 'react';

/**
 * A body that scrolls with nothing focusable inside takes the focus itself, so a keyboard can
 * scroll it; a body with a field or a button keeps the first focus on that control.
 */
export function useScrollableBody() {
  const bodyRef = useRef<HTMLDivElement>(null);
  const [scrollable, setScrollable] = useState(false);
  useEffect(() => {
    const body = bodyRef.current;
    if (!body) return;
    const check = () =>
      setScrollable(
        body.scrollHeight > body.clientHeight &&
          !body.querySelector('a[href], button, input, select, textarea, [tabindex]'),
      );
    check();
    const observer = new ResizeObserver(check);
    observer.observe(body);
    return () => observer.disconnect();
  });
  return { bodyRef, scrollable };
}
