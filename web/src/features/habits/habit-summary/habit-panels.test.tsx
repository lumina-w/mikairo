import { screen, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  HabitHistoryPanel,
  HabitProgressPanel,
} from '@/features/habits/habit-summary/habit-panels';
import type { HabitStats, PeriodResult } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { addDaysLocal } from '@/shared/lib/dates';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const habit = example<Habit>('getHabit');
const TODAY = '2026-11-20';

const serve = (count: number) => {
  const [result] = example<{ results: PeriodResult[] }>('getHabitHistory').results;
  if (!result) throw new Error('The contract lacks an example');
  const results = Array.from({ length: count }, (_, index): PeriodResult => {
    const date = addDaysLocal('2026-11-19', -index);
    return { ...result, id: date, period_start: date, period_end: date };
  });
  server.use(
    http.get('/habits/{id}/history', () =>
      HttpResponse.json({ count, next: null, previous: null, results }),
    ),
    http.get('/habits/{id}/stats', () =>
      HttpResponse.json({ ...example<HabitStats>('getHabitStats'), series: [] }),
    ),
  );
};

beforeEach(() => {
  mockSession.signedIn = true;
  vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-11-20T15:00:00Z') });
});
afterEach(() => {
  vi.useRealTimers();
});

describe('the panels of the summary of a habit (flow 07)', () => {
  it('draws the last two weeks of a daily habit with its figures', async () => {
    serve(19);
    renderUi(<HabitProgressPanel habit={habit} today={TODAY} />);
    expect(await screen.findByText('14 de 14 días cumplidos')).toBeInTheDocument();
    expect(screen.getByText('Mejor racha')).toBeInTheDocument();
  });

  it('draws the days of a yes or no habit', async () => {
    serve(19);
    renderUi(
      <HabitProgressPanel
        habit={{ ...habit, unit: 'yes_no', minimum: 1, target: 1 }}
        today={TODAY}
      />,
    );
    expect(await screen.findByText('19 de 19 días cumplidos')).toBeInTheDocument();
  });

  it('lists the last six periods, only to read', async () => {
    serve(19);
    renderUi(<HabitHistoryPanel habit={habit} today={TODAY} />);
    const list = within(await screen.findByRole('region', { name: 'Historial' }));
    expect(list.getAllByRole('listitem')).toHaveLength(6);
    expect(list.queryByRole('button')).not.toBeInTheDocument();
  });

  it('says so before the first period', async () => {
    serve(0);
    renderUi(
      <>
        <HabitProgressPanel habit={habit} today={TODAY} />
        <HabitHistoryPanel habit={habit} today={TODAY} />
      </>,
    );
    expect(await screen.findAllByText('Todavía no hay datos.')).toHaveLength(2);
  });
});
