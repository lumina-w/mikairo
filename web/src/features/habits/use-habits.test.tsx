import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook } from '@testing-library/react';
import { HttpResponse, http } from 'msw';
import type { ReactNode } from 'react';
import { beforeEach, describe, expect, it } from 'vitest';
import { type HabitCreate, useCreateHabit } from '@/features/habits/use-habits';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';

const server = setupMockServer();
const base = 'http://app.mikairo.localhost:5174/api/v1';

const body: HabitCreate = {
  subcategory: '7f6e5d4c-3b2a-4190-8e7d-6c5b4a392817',
  title: 'Drink water',
  link_type: 'free',
  unit: 'milliliters',
  minimum: 1500,
  target: 2000,
  frequency: 'daily',
  repeatable: false,
  month_days_confirmed: false,
  recurrence_end: 'never',
  start: 'today',
  horizon_days: 30,
};

function renderCreate() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return renderHook(() => useCreateHabit(), { wrapper: Wrapper }).result;
}

beforeEach(() => {
  mockSession.signedIn = true;
});

describe('useCreateHabit (flow 06 revision, decision 1)', () => {
  it('reuses the key after a network failure and renews it once the server answers', async () => {
    const keys: (string | null)[] = [];
    const answers = [
      () => HttpResponse.error(),
      () => HttpResponse.json({ code: 'habit_title_taken' }, { status: 409 }),
      () => HttpResponse.json({ id: 'h1' }, { status: 201 }),
      () => HttpResponse.json({ id: 'h2' }, { status: 201 }),
    ];
    server.use(
      http.post(`${base}/habits`, ({ request }) => {
        keys.push(request.headers.get('Idempotency-Key'));
        return answers[keys.length - 1]!();
      }),
    );
    const result = renderCreate();
    await expect(result.current.mutateAsync(body)).rejects.toBeTruthy();
    await expect(result.current.mutateAsync(body)).rejects.toBeTruthy();
    await result.current.mutateAsync(body);
    await result.current.mutateAsync(body);

    expect(keys.every(Boolean)).toBe(true);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[1]);
    expect(keys[3]).not.toBe(keys[2]);
  });
});
