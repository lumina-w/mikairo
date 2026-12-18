import { act, renderHook, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { useWallet } from '@/features/gamification/use-wallet';
import { setupMockServer } from '@/test/msw';
import { useMe, useUpdateMe } from '@/features/account/use-me';

setupMockServer();

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe('account data hooks', () => {
  it('reads the account and applies an update optimistically', async () => {
    const Wrapper = wrapper();
    const { result } = renderHook(() => ({ me: useMe(), update: useUpdateMe() }), {
      wrapper: Wrapper,
    });
    await waitFor(() => expect(result.current.me.data?.timezone).toBe('America/Bogota'));
    act(() => result.current.update.mutate({ week_start_day: 6 }));
    await waitFor(() => expect(result.current.me.data?.week_start_day).toBe(6));
    await waitFor(() => expect(result.current.update.isSuccess).toBe(true));
  });

  it('rolls back when the update fails', async () => {
    const Wrapper = wrapper();
    const { result } = renderHook(() => ({ me: useMe(), update: useUpdateMe() }), {
      wrapper: Wrapper,
    });
    await waitFor(() => expect(result.current.me.data).toBeDefined());
    const before = result.current.me.data?.display_name;
    const server = (await import('@/mocks/node')).server;
    const { http } = await import('@/mocks/http');
    const { HttpResponse } = await import('msw');
    server.use(
      http.patch('/me', () =>
        HttpResponse.json(
          { type: 't', title: 'Bad', status: 400, code: 'validation_error' },
          { status: 400 },
        ),
      ),
    );
    act(() => result.current.update.mutate({ display_name: 'Otro' }));
    await waitFor(() => expect(result.current.update.isError).toBe(true));
    expect(result.current.me.data?.display_name).toBe(before);
  });

  it('reads the wallet with the server coin values', async () => {
    const { result } = renderHook(() => useWallet(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.data?.streak_freeze_price).toBe(100));
  });
});
