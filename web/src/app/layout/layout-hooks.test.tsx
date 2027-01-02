import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { dismissToast, Toaster } from '@mikairo/ui';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { describe, expect, it, vi } from 'vitest';
import { i18n } from '@/shared/i18n/i18n';
import { setupMockServer } from '@/test/msw';
import { useAccountPreferences } from '@/app/layout/use-account-preferences';
import { releaseNotices, useTimerLockStore } from '@/app/layout/timer-lock-store';
import { useRejectedChanges } from '@/app/layout/use-rejected-changes';
import { useAchievedObjectives } from '@/app/layout/use-achieved-objectives';
import { CHANGE_REJECTED, OBJECTIVE_ACHIEVED } from '@/shared/offline/sync-engine';
import { HttpResponse } from 'msw';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import type { components } from '@/shared/api/schema.gen';
import { useWeekLabel } from '@/app/layout/use-week-label';

const server = setupMockServer();

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe('layout hooks', () => {
  it.each([
    [{ entity: 'habit_log', code: 'validation_error' }, /uno de tus cambios/],
    [{ entity: 'stopwatch_run', code: 'validation_error' }, /No pudimos guardar el cronómetro/],
    [{ entity: 'stopwatch_run', code: 'stopwatch_already_running' }, /ya hay otro abierto/],
    [{ entity: 'stopwatch_run', code: 'day_already_logged' }, /ya tiene su registro/],
  ])('tells the person that the server refused %o', async (detail, message) => {
    dismissToast();
    render(<Toaster label="Notificaciones" />);
    renderHook(() => useRejectedChanges());
    act(() => void window.dispatchEvent(new CustomEvent(CHANGE_REJECTED, { detail })));
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it('keeps a refused change for the end of the timer that locks the app', async () => {
    dismissToast();
    useTimerLockStore.setState({
      timers: { run: { startedAt: new Date().toISOString(), leave: () => Promise.resolve() } },
    });
    render(<Toaster label="Notificaciones" />);
    renderHook(() => useRejectedChanges());
    const refuse = (entity: string) =>
      act(
        () =>
          void window.dispatchEvent(
            new CustomEvent(CHANGE_REJECTED, { detail: { entity, code: 'validation_error' } }),
          ),
      );
    refuse('habit_log');
    refuse('stopwatch_run');
    expect(await screen.findByText(/No pudimos guardar el cronómetro/)).toBeInTheDocument();
    expect(screen.queryByText(/uno de tus cambios/)).toBeNull();
    act(() => {
      useTimerLockStore.setState({ timers: {} });
      releaseNotices();
    });
    expect(await screen.findByText(/uno de tus cambios/)).toBeInTheDocument();
  });

  it('says that a record achieved an objective', async () => {
    dismissToast();
    render(<Toaster label="Notificaciones" />);
    renderHook(() => useAchievedObjectives());
    const detail = { title: 'Leer libros' };
    act(() => void window.dispatchEvent(new CustomEvent(OBJECTIVE_ACHIEVED, { detail })));
    expect(await screen.findByText('Cumpliste «Leer libros»: pasó a Logrado.')).toBeInTheDocument();
  });

  it('builds the R12 week label from the account timezone and week start', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-12T15:00:00Z'), toFake: ['Date'] });
    const { result } = renderHook(() => useWeekLabel(), { wrapper });
    expect(result.current).toBeNull();
    await waitFor(() =>
      expect(result.current).toEqual({ title: 'Semana 46', range: '9 al 15 nov' }),
    );
    vi.useRealTimers();
  });

  it('keeps the week in progress until a new start day takes effect', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-12T15:00:00Z'), toFake: ['Date'] });
    server.use(
      http.get('/me', () =>
        HttpResponse.json({
          ...example<components['schemas']['User']>('getMe'),
          week_start_day: 6,
          week_starts: [
            { day: 0, effective_on: '2026-11-01' },
            { day: 6, effective_on: '2026-11-15' },
          ],
        }),
      ),
    );
    const { result } = renderHook(() => useWeekLabel(), { wrapper });
    await waitFor(() =>
      expect(result.current).toEqual({ title: 'Semana 46', range: '9 al 14 nov' }),
    );
    vi.useRealTimers();
  });

  it('applies the account language and theme', async () => {
    await i18n.changeLanguage('en');
    renderHook(() => useAccountPreferences(), { wrapper });
    await waitFor(() => expect(i18n.language).toBe('es'));
    expect(document.documentElement.hasAttribute('data-theme')).toBe(false);
  });

  it('keeps a language chosen on screen before the account saves it', async () => {
    function Screen() {
      useAccountPreferences();
      return <p>{useTranslation('common').t('actions.cancel')}</p>;
    }
    await i18n.changeLanguage('en');
    render(<Screen />, { wrapper });
    await waitFor(() => expect(i18n.language).toBe('es'));
    await act(() => i18n.changeLanguage('en'));
    await act(() => new Promise((resolve) => setTimeout(resolve, 20)));
    expect(i18n.language).toBe('en');
    await act(() => i18n.changeLanguage('es'));
  });
});
