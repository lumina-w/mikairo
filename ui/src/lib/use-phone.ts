import { useSyncExternalStore } from 'react';

/** Below the `md` breakpoint (768 px), where what floats becomes a sheet. */
const PHONE_QUERY = '(max-width: 47.98rem)';

const media = () =>
  typeof window !== 'undefined' && typeof window.matchMedia === 'function'
    ? window.matchMedia(PHONE_QUERY)
    : undefined;

function subscribe(onChange: () => void) {
  const query = media();
  query?.addEventListener('change', onChange);
  return () => query?.removeEventListener('change', onChange);
}

/** Whether the window is as narrow as a phone; false where there is no `matchMedia`. */
export const usePhone = () =>
  useSyncExternalStore(
    subscribe,
    () => media()?.matches ?? false,
    () => false,
  );
