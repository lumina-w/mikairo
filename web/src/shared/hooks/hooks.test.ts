import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { useSyncStore } from '@/shared/offline/sync-store';
import { DESKTOP_QUERY, useMediaQuery } from '@/shared/hooks/use-media-query';
import { useOnline } from '@/shared/hooks/use-online';
import { useReducedMotion } from '@/shared/hooks/use-reduced-motion';

describe('cross-cutting hooks', () => {
  it('follows the browser connectivity events', () => {
    const spy = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true);
    const { result } = renderHook(() => useOnline());
    expect(result.current).toBe(true);
    spy.mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });
    expect(result.current).toBe(false);
  });

  it('reads the reduced motion preference', () => {
    const { result } = renderHook(() => useReducedMotion());
    expect(result.current).toBe(false);
  });

  it('updates the sync state', () => {
    act(() => useSyncStore.getState().set({ state: 'pending', pendingCount: 3 }));
    expect(useSyncStore.getState()).toMatchObject({ state: 'pending', pendingCount: 3 });
  });

  it('follows a media query and stops listening on unmount', () => {
    let matches = false;
    const listeners = new Set<() => void>();
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query: string) =>
        ({
          get matches() {
            return query === DESKTOP_QUERY && matches;
          },
          media: query,
          addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
          removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
        }) as unknown as MediaQueryList,
    );
    const { result, unmount } = renderHook(() => useMediaQuery(DESKTOP_QUERY));
    expect(result.current).toBe(false);
    act(() => {
      matches = true;
      listeners.forEach((listener) => listener());
    });
    expect(result.current).toBe(true);
    unmount();
    expect(listeners.size).toBe(0);
  });
});
