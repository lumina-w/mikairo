import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { server } from '@/mocks/node';
import { setupMockServer } from '@/test/msw';
import { usePublicParameters, usePublicPlans, usePublicProduct } from '@/shared/api/catalog';

setupMockServer();

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

describe('public catalog hooks', () => {
  it('fetches public product profile, parameters and active plans', async () => {
    const { result } = renderHook(
      () => ({
        product: usePublicProduct(),
        parameters: usePublicParameters(),
        plans: usePublicPlans(),
      }),
      { wrapper: wrapper() },
    );

    await waitFor(() => expect(result.current.product.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.parameters.isSuccess).toBe(true));
    await waitFor(() => expect(result.current.plans.isSuccess).toBe(true));

    expect(result.current.product.data?.docs_url).toBe('https://docs.kairo.co');
    expect(result.current.parameters.data?.gamification.streak_freeze_price).toBe(100);
    expect(result.current.plans.data?.[0]?.code).toBe('free');
  });

  it('surfaces an ApiError when a public catalog endpoint returns an error status', async () => {
    server.use(
      http.get('/api/v1/public/parameters', () =>
        HttpResponse.json(
          { type: 'about:blank', title: 'Unavailable', status: 503, code: 'service_unavailable' },
          { status: 503 },
        ),
      ),
    );

    const { result } = renderHook(() => usePublicParameters(), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toMatchObject({ status: 503 });
  });
});
