import { screen } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { WeekPage } from '@/features/week/week-page';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

function Where() {
  const location = useLocation();
  return <output data-testid="path">{location.pathname}</output>;
}

function renderAt(route: string) {
  return renderUi(
    <>
      <Routes>
        <Route path="/week" element={<WeekPage />} />
        <Route path="/week/:isoWeek" element={<WeekPage />} />
      </Routes>
      <Where />
    </>,
    { route },
  );
}

beforeEach(() => {
  mockSession.signedIn = true;
});

describe('week grid (artboards 4a to 4c)', () => {
  it('shows the habits with a named status per day and the counter', async () => {
    renderAt('/week/2026-11-09');
    expect(await screen.findByRole('heading', { level: 1, name: 'Semana 46' })).toBeInTheDocument();
    expect(
      screen.getByRole('table', { name: 'Cumplimiento por hábito y día' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('rowheader', { name: 'Drink water' })).toBeInTheDocument();
    expect(screen.getByRole('img', { name: /^Drink water, Lunes 9: / })).toBeInTheDocument();
    expect(screen.getByText('0 de 7 cumplidos')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Drink water' })).toHaveAttribute(
      'href',
      expect.stringMatching(/^\/habits\//),
    );
    expect(screen.getAllByText('Programado').length).toBeGreaterThan(0);
  });

  it('moves to the previous week', async () => {
    const { user } = renderAt('/week/2026-11-09');
    await user.click(await screen.findByRole('button', { name: 'Semana anterior' }));
    expect(screen.getByTestId('path')).toHaveTextContent('/week/2026-11-02');
  });
});
