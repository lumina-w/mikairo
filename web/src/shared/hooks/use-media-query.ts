import { useSyncExternalStore } from 'react';

/** Desktop breakpoint of the handoff (1024 px). */
export const DESKTOP_QUERY = '(min-width: 64rem)';
/** Below the tablet width. */
export const PHONE_QUERY = '(max-width: 767px)';

/** Live result of a CSS media query (layout choices that CSS alone cannot make, e.g. chart sizes). */
export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const media = window.matchMedia(query);
      media.addEventListener('change', onChange);
      return () => media.removeEventListener('change', onChange);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}
