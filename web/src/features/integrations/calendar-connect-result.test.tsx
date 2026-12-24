import { screen } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readConnectResult } from '@/features/integrations/calendar-connect';
import { CalendarConnectResult } from '@/features/integrations/calendar-connect-result';
import { http } from '@/mocks/http';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

function Where() {
  const location = useLocation();
  return <output data-testid="where">{`${location.pathname}${location.search}`}</output>;
}

function renderAt(route: string, onChooseCalendars?: () => void) {
  return renderUi(
    <Routes>
      <Route
        path="*"
        element={
          <>
            <CalendarConnectResult returnTo="today" onChooseCalendars={onChooseCalendars} />
            <Where />
          </>
        }
      />
    </Routes>,
    { route },
  );
}

describe('calendar connect result (flow 12)', () => {
  afterEach(() => vi.restoreAllMocks());

  it('reads the callback result, every unknown code as generic', () => {
    const read = (query: string) => readConnectResult(new URLSearchParams(query));
    expect(read('result=connected')).toEqual({ kind: 'connected' });
    expect(read('result=error&code=access_denied')).toEqual({
      kind: 'error',
      code: 'access_denied',
    });
    expect(read('result=error&code=weird')).toEqual({ kind: 'error', code: 'generic' });
    expect(read('result=error')).toEqual({ kind: 'error', code: 'generic' });
    expect(read('connected=1')).toBeNull();
  });

  it('shows the success banner with a link to the calendar choice and strips the address', async () => {
    renderAt('/today?result=connected&tab=x');
    expect(await screen.findByText('Google Calendar conectado')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Elegir calendarios' })).toHaveAttribute(
      'href',
      '/settings/calendar',
    );
    expect(screen.getByTestId('where')).toHaveTextContent('/today?tab=x');
  });

  it('on the settings page the success action takes the person to the list', async () => {
    const choose = vi.fn();
    const { user } = renderAt('/settings/calendar?result=connected', choose);
    await user.click(await screen.findByRole('button', { name: 'Elegir calendarios' }));
    expect(choose).toHaveBeenCalledOnce();
  });

  it('shows the error of the code and retries the same connection', async () => {
    const assign = vi.fn();
    vi.spyOn(window, 'location', 'get').mockReturnValue(
      Object.assign(new URL(window.location.href), { assign }) as unknown as Location,
    );
    let returnTo: unknown;
    server.use(
      http.post('/integrations/google-calendar/connect', async ({ request }) => {
        returnTo = (await request.json())?.return_to;
        return HttpResponse.json({ authorization_url: 'https://accounts.google.com/o/oauth2' });
      }),
    );
    const { user } = renderAt('/today?result=error&code=access_denied');
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'No diste permiso para leer tu calendario',
    );
    expect(screen.getByTestId('where')).toHaveTextContent(/^\/today$/);
    await user.click(screen.getByRole('button', { name: 'Intentar de nuevo' }));
    await vi.waitFor(() =>
      expect(assign).toHaveBeenCalledWith('https://accounts.google.com/o/oauth2'),
    );
    expect(returnTo).toBe('today');
  });

  it('shows nothing without a callback result', () => {
    renderAt('/today');
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(screen.queryByText('Google Calendar conectado')).not.toBeInTheDocument();
  });
});
