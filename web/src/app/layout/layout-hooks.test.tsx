import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { i18n } from '@/shared/i18n/i18n';
import { errorReference } from '@/shared/lib/error-reference';
import { setupMockServer } from '@/test/msw';
import { useAccountPreferences } from '@/app/layout/use-account-preferences';
import { useWeekLabel } from '@/app/layout/use-week-label';

setupMockServer();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('layout hooks', () => {
  it('builds the R12 week label from the account timezone and week start', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-12T15:00:00Z'), toFake: ['Date'] });
    const { result } = renderHook(() => useWeekLabel(), { wrapper });
    expect(result.current).toBeNull();
    await waitFor(() =>
      expect(result.current).toEqual({ title: 'Semana 46', range: '9 al 15 nov' }),
    );
    vi.useRealTimers();
  });

  it('applies the account language and theme', async () => {
    await i18n.changeLanguage('en');
    renderHook(() => useAccountPreferences(), { wrapper });
    await waitFor(() => expect(i18n.language).toBe('es'));
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('creates short random error references', () => {
    expect(errorReference()).toMatch(/^[0-9A-F]{4}-[0-9A-F]{4}$/);
  });
});
