import { screen } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { CalendarPage } from '@/features/calendar/calendar-page';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

function Where() {
  return <output aria-label="path">{useLocation().pathname}</output>;
}

function page(route: string) {
  return renderUi(
    <>
      <Routes>
        <Route path="/calendar/:param?" element={<CalendarPage />} />
      </Routes>
      <Where />
    </>,
    { route },
  );
}

describe('calendar page', () => {
  it('shows the month grid and opens a day', async () => {
    const { user } = page('/calendar/2026-11');
    expect(
      await screen.findByRole('heading', { level: 1, name: /^Noviembre de 2026$/i }),
    ).toBeInTheDocument();
    expect(screen.getByRole('grid')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^8 de noviembre: 67/ }));
    expect(screen.getByLabelText('path')).toHaveTextContent('/calendar/2026-11-08');
  });

  it('shows the habits, the logs and the blocks of the open day', async () => {
    page('/calendar/2026-11-09');
    expect(await screen.findAllByText('Drink water')).not.toHaveLength(0);
    expect(screen.getAllByText('Registros y sesiones').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Focus block').length).toBeGreaterThan(0);
  });

  it('switches the grid to a list', async () => {
    const { user } = page('/calendar/2026-11');
    await user.click(await screen.findByRole('button', { name: 'Ver como lista' }));
    expect(screen.getByRole('button', { name: 'Ver como lista' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });
});
