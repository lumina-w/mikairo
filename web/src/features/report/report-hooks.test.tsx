import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it } from 'vitest';
import { lastClosedWeek } from '@/mocks/handlers/reports';
import { setupMockServer } from '@/test/msw';
import { habitVerdict, reportDaysRatio } from '@/shared/lib/report-presentation';
import { useWeeklyReport, type WeeklyReportHabit } from '@/features/report/use-report';

setupMockServer();

function wrapper() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
}

const habit = (patch: Partial<WeeklyReportHabit>): WeeklyReportHabit => ({
  habit: 'h',
  title: 'Water',
  kind: 'positive',
  unit: 'milliliters',
  frequency: 'daily',
  minimum: 1.5,
  target: 2,
  total_value: 11,
  daily_average: 1.6,
  met_minimum: true,
  met_target: false,
  clean_days: null,
  due_days: 7,
  protected_by_freeze: false,
  best_streak: 4,
  focus: null,
  ...patch,
});

describe('weekly report (R11)', () => {
  it('gives each habit its verdict', () => {
    expect(habitVerdict(habit({ met_target: true }))).toBe('goal');
    expect(habitVerdict(habit({}))).toBe('met');
    expect(habitVerdict(habit({ met_minimum: false }))).toBe('near');
    expect(habitVerdict(habit({ kind: 'negative', clean_days: 7, due_days: 7 }))).toBe('clean');
    expect(
      habitVerdict(habit({ kind: 'negative', clean_days: 6, due_days: 7, met_minimum: true })),
    ).toBe('met');
    expect(
      habitVerdict(habit({ kind: 'negative', clean_days: 5, due_days: 7, met_minimum: false })),
    ).toBe('near');
  });

  it('gives the share of scheduled days met, hidden when no daily day was due', () => {
    expect(reportDaysRatio({ days_due: 14, days_met: 12 })).toBeCloseTo(12 / 14);
    expect(reportDaysRatio({ days_due: 0, days_met: 0 })).toBeNull();
  });

  it('serves the best streak and the days of the week (R11)', async () => {
    const week = lastClosedWeek();
    const { result } = renderHook(() => useWeeklyReport(week, true), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.data).toBeDefined());
    const summary = result.current.data?.payload.summary;
    expect(summary).toMatchObject({ best_streak: 12, days_due: 14, days_met: 12 });
    expect(result.current.data?.payload.habits.every((h) => h.best_streak >= 0)).toBe(true);
  });

  it('loads a closed week and marks it read once', async () => {
    const week = lastClosedWeek();
    const { result } = renderHook(() => useWeeklyReport(week, true), { wrapper: wrapper() });
    await waitFor(() => expect(result.current.data?.week_start).toBe(week));
    await waitFor(() => expect(result.current.data?.read_at).not.toBeNull());
  });

  it('answers 404 for a week that has not closed', async () => {
    const { result } = renderHook(() => useWeeklyReport('2099-01-05', true), {
      wrapper: wrapper(),
    });
    await waitFor(() => expect(result.current.error).toMatchObject({ status: 404 }));
  });
});
