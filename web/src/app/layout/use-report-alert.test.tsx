import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, renderHook, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import type { components } from '@/shared/api/schema.gen';
import { db } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { useTimerLockStore } from '@/app/layout/timer-lock-store';
import { useReportAlert } from '@/app/layout/use-report-alert';

const server = setupMockServer();

/** Monday 16-11-2026 at 09:30 in Bogota, the timezone of the mocked account (weeks start on Monday). */
const MONDAY_0930 = new Date('2026-11-16T14:30:00Z');
const WEEK_BODY = 'Mira cómo te fue en la semana 46.';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function stubNotifications(permission: NotificationPermission) {
  const shown = vi.fn();
  const NotificationStub = Object.assign(
    function (this: unknown, title: string, options: NotificationOptions) {
      shown(title, options.body);
    },
    { permission },
  );
  vi.stubGlobal('Notification', NotificationStub);
  return { shown, NotificationStub };
}

function setVisibility(state: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(state);
  document.dispatchEvent(new Event('visibilitychange'));
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 50));

/** Resolves once the mocked account (`GET /me`) was answered. */
function accountServed(): Promise<void> {
  return new Promise((resolve) => {
    const listener = ({ request }: { request: Request }) => {
      if (new URL(request.url).pathname.endsWith('/me')) {
        server.events.removeListener('response:mocked', listener);
        resolve();
      }
    };
    server.events.on('response:mocked', listener);
  });
}

describe('useReportAlert (local report alert, flow 17 decision 7)', () => {
  afterEach(async () => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    await db.ui_state.clear();
  });

  it('waits for the end of the timer that locks the app', async () => {
    vi.useFakeTimers({ now: MONDAY_0930, toFake: ['Date'] });
    const { shown } = stubNotifications('granted');
    useTimerLockStore.setState({
      timers: { run: { startedAt: new Date().toISOString(), leave: () => Promise.resolve() } },
    });
    const served = accountServed();
    renderHook(() => useReportAlert(), { wrapper });
    await served;
    await act(settle);
    expect(shown).not.toHaveBeenCalled();
    act(() => useTimerLockStore.setState({ timers: {} }));
    await waitFor(() => expect(shown).toHaveBeenCalledWith('Tu reporte está listo', WEEK_BODY));
  });

  it('announces the closed week once per device at 09:00 on the first day of the week', async () => {
    vi.useFakeTimers({ now: MONDAY_0930, toFake: ['Date'] });
    const { shown } = stubNotifications('granted');
    const first = renderHook(() => useReportAlert(), { wrapper });
    await waitFor(() => expect(shown).toHaveBeenCalledWith('Tu reporte está listo', WEEK_BODY));
    await waitFor(async () =>
      expect((await db.ui_state.get('alert:report_shown'))?.value).toBe('2026-11-16'),
    );
    first.unmount();

    renderHook(() => useReportAlert(), { wrapper });
    await settle();
    expect(shown).toHaveBeenCalledTimes(1);
  });

  it('fires at the computed instant while the app stays open', async () => {
    // One second before 09:00 local: the first check finds nothing and schedules the next one.
    vi.useFakeTimers({ now: new Date('2026-11-16T13:59:59Z'), toFake: ['Date'] });
    const { shown } = stubNotifications('granted');
    const served = accountServed();
    renderHook(() => useReportAlert(), { wrapper });
    await served;
    await settle();
    expect(shown).not.toHaveBeenCalled();
    vi.setSystemTime(new Date('2026-11-16T14:00:01Z'));
    await waitFor(() => expect(shown).toHaveBeenCalledWith('Tu reporte está listo', WEEK_BODY), {
      timeout: 3000,
    });
  });

  it('checks again when the app becomes visible, not while it is hidden', async () => {
    vi.useFakeTimers({ now: MONDAY_0930, toFake: ['Date'] });
    const { shown, NotificationStub } = stubNotifications('default');
    // The visibility listener exists only once the account arrived; a busy machine can take longer than `settle`.
    const served = accountServed();
    renderHook(() => useReportAlert(), { wrapper });
    await served;
    await settle();
    expect(shown).not.toHaveBeenCalled();

    NotificationStub.permission = 'granted';
    setVisibility('hidden');
    await settle();
    expect(shown).not.toHaveBeenCalled();

    setVisibility('visible');
    await waitFor(() => expect(shown).toHaveBeenCalledWith('Tu reporte está listo', WEEK_BODY), {
      timeout: 3000,
    });
  });

  it('stays silent on a day that starts no period', async () => {
    vi.useFakeTimers({ now: new Date('2026-11-17T14:30:00Z'), toFake: ['Date'] });
    const { shown } = stubNotifications('granted');
    renderHook(() => useReportAlert(), { wrapper });
    await settle();
    expect(shown).not.toHaveBeenCalled();
    expect(await db.ui_state.get('alert:report_shown')).toBeUndefined();
  });

  it('stays silent when the account turned report alerts off', async () => {
    type User = components['schemas']['User'];
    server.use(
      http.get('/me', () =>
        HttpResponse.json({ ...example<User>('getMe'), notify_reports: false }),
      ),
    );
    vi.useFakeTimers({ now: MONDAY_0930, toFake: ['Date'] });
    const { shown } = stubNotifications('granted');
    const served = accountServed();
    renderHook(() => useReportAlert(), { wrapper });
    await served;
    await settle();
    expect(shown).not.toHaveBeenCalled();
  });
});
