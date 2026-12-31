import { screen } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { BestStreakKpi, CompletionKpi } from '@/features/habits/habit-detail/habit-stats';
import type { HabitStats } from '@/features/habits/use-habit-detail';
import type { Habit } from '@/features/habits/use-habits';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();
const stats = (periods_met: number, periods_due: number): HabitStats => ({
  ...example<HabitStats>('getHabitStats'),
  periods_met,
  periods_due,
});

beforeEach(() => {
  mockSession.signedIn = true;
});

describe('the figures of a habit, in the unit of its frequency (R9)', () => {
  it.each([
    ['daily', 12, 14, '12 de 14 días cumplidos'],
    ['daily', 1, 1, '1 de 1 día cumplido'],
    ['weekly', 2, 3, '2 de 3 semanas cumplidas'],
    ['biweekly', 1, 2, '1 de 2 quincenas cumplidas'],
    ['monthly', 0, 1, '0 de 1 mes cumplido'],
    ['quarterly', 1, 2, '1 de 2 trimestres cumplidos'],
  ] as const)('says what the completion of a %s habit counts', (frequency, met, due, text) => {
    renderUi(<CompletionKpi stats={stats(met, due)} frequency={frequency} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('finds the frequency by the habit of the figures when it is not given', async () => {
    server.use(
      http.get('/habits/{id}', () =>
        HttpResponse.json({ ...example<Habit>('getHabit'), frequency: 'weekly' }),
      ),
    );
    renderUi(<CompletionKpi stats={stats(2, 3)} />);
    expect(await screen.findByText('2 de 3 semanas cumplidas')).toBeInTheDocument();
  });

  it.each([
    ['daily', 16, /^16\sdías$/],
    ['daily', 1, /^1\sdía$/],
    ['weekly', 5, /^5\ssemanas$/],
    // Each fortnight adds two weeks to the streak.
    ['biweekly', 4, /^4\ssemanas$/],
    ['monthly', 3, /^3\smeses$/],
    ['quarterly', 2, /^trimestres seguidos$/],
  ] as const)('says the unit of the best streak of a %s habit: %i', (frequency, best, text) => {
    renderUi(<BestStreakKpi best={best} frequency={frequency} />);
    expect(screen.getByText(text)).toBeInTheDocument();
  });

  it('gives the best streak alone while its unit is not known', () => {
    renderUi(<BestStreakKpi best={16} />);
    expect(screen.getByText('16')).toBeInTheDocument();
  });
});
