import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { useMediaQuery } from '@/shared/hooks/use-media-query';
import { setupMockServer } from '@/test/msw';
import { anchorFor, quarterOf, useDashboard } from '@/features/dashboard/use-dashboard';

setupMockServer();

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe('dashboard periods', () => {
  it('moves the anchor by whole periods', () => {
    expect(anchorFor('week', 0, '2026-11-10')).toBe('2026-11-10');
    expect(anchorFor('week', -1, '2026-11-10')).toBe('2026-11-03');
    expect(anchorFor('month', -1, '2026-11-10')).toBe('2026-10-01');
    expect(anchorFor('month', -11, '2026-11-10')).toBe('2025-12-01');
    expect(anchorFor('quarter', -1, '2026-11-10')).toBe('2026-08-01');
    expect(anchorFor('quarter', -4, '2026-02-10')).toBe('2025-02-01');
  });

  it('numbers quarters', () => {
    expect(quarterOf('2026-01-31')).toBe(1);
    expect(quarterOf('2026-06-30')).toBe(2);
    expect(quarterOf('2026-11-10')).toBe(4);
  });
});

describe('useDashboard', () => {
  it('loads every panel with the filters and stays idle offline', async () => {
    const { result, rerender } = renderHook(
      ({ online }) =>
        useDashboard(
          { period: 'month', anchor: '2026-11-10', category: 'c1', kind: 'positive' },
          '2026-10-01',
          online,
        ),
      { wrapper: wrapper(), initialProps: { online: true } },
    );
    await waitFor(() => {
      expect(Object.values(result.current).every((panel) => panel.isSuccess)).toBe(true);
    });
    expect(result.current.summary.data?.range_start).toBe('2026-11-01');
    expect(result.current.previous.data?.range_start).toBe('2026-10-01');
    expect(result.current.trend.data?.weeks).toHaveLength(8);
    expect(result.current.heatmap.data?.year).toBe(2026);
    rerender({ online: false });
    expect(result.current.summary.fetchStatus).toBe('idle');
  });
});

describe('useMediaQuery', () => {
  it('follows the media query', () => {
    let listener: (() => void) | undefined;
    let matches = false;
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          media: query,
          get matches() {
            return matches;
          },
          addEventListener: (_: string, fn: () => void) => {
            listener = fn;
          },
          removeEventListener: () => {
            listener = undefined;
          },
        }) as unknown as MediaQueryList,
    );
    const { result, unmount } = renderHook(() => useMediaQuery('(min-width: 64rem)'));
    expect(result.current).toBe(false);
    act(() => {
      matches = true;
      listener?.();
    });
    expect(result.current).toBe(true);
    unmount();
    vi.restoreAllMocks();
  });
});
