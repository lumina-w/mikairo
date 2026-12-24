import { screen } from '@testing-library/react';
import { Route, Routes, useLocation } from 'react-router';
import { beforeEach, describe, expect, it } from 'vitest';
import { RedesignPage } from '@/features/redesign/redesign-page';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

function Where() {
  const location = useLocation();
  return <output data-testid="path">{location.pathname}</output>;
}

beforeEach(() => {
  mockSession.signedIn = true;
});

describe('screens waiting for the rules redesign', () => {
  it('says the screen is being redesigned and leads to the week', async () => {
    const { user } = renderUi(
      <>
        <Routes>
          <Route path="/reports" element={<RedesignPage />} />
          <Route path="*" element={null} />
        </Routes>
        <Where />
      </>,
      { route: '/reports' },
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Estamos rediseñando esta pantalla' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Ir a la semana' }));
    expect(screen.getByTestId('path')).toHaveTextContent('/week');
  });
});
