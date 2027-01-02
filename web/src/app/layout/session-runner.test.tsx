import { act, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SessionRunner } from '@/app/layout/session-runner';
import { showLocalNotification } from '@/features/notifications/local-notifications';
import { useSessionStore } from '@/features/sessions/session-store';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { wipeLocalData } from '@/shared/offline/db';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

vi.mock('@/features/notifications/local-notifications', async (original) => ({
  ...(await original<typeof import('@/features/notifications/local-notifications')>()),
  showLocalNotification: vi.fn(() => Promise.resolve()),
}));

const server = setupMockServer();

/** A session whose block ends in the given time. */
async function runningBlock(visibility: DocumentVisibilityState, leftMs: number) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibility);
  server.use(http.get('/calendar/events', ({ response }) => response(200).json([])));
  await useSessionStore.getState().start({
    habitId: 'habit-write',
    habitTitle: 'Escribir',
    config: { work_minutes: 25, break_minutes: 5, long_break_minutes: null, cycles: 4 },
    presetId: null,
    eventInstance: 'block',
    blockEnd: Date.now() + leftMs,
  });
  renderUi(<SessionRunner />);
}

/** A session whose block ended a second ago. */
async function endedBlock(visibility: DocumentVisibilityState) {
  await runningBlock(visibility, -1000);
  await waitFor(() => expect(useSessionStore.getState().active).toBeNull());
}

beforeEach(async () => {
  await wipeLocalData();
  vi.mocked(showLocalNotification).mockClear();
  mockSession.signedIn = true;
  useSessionStore.setState({ active: null, restored: true });
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('the end of a session (flow 16, step 5)', () => {
  it('shows a notice on the device when its block ends with the app hidden', async () => {
    await endedBlock('hidden');
    await waitFor(() =>
      expect(showLocalNotification).toHaveBeenCalledWith(
        'Escribir',
        expect.stringContaining('El bloque de Escribir terminó'),
        'kairo-session',
      ),
    );
  });

  it('leaves it to the toast while the app is on screen', async () => {
    await endedBlock('visible');
    expect(showLocalNotification).not.toHaveBeenCalled();
  });
});

describe('the warning before the block ends (flow 16, step 5)', () => {
  // The matcher is typed as any, which the lint rules do not let into a call.
  const warning = [
    'Escribir',
    expect.stringContaining('alarga el bloque') as string,
    'kairo-session-block',
  ];

  it('reaches the device once per end with the app hidden', async () => {
    await runningBlock('hidden', 4 * 60_000);
    await waitFor(() => expect(showLocalNotification).toHaveBeenCalledWith(...warning));
    // The clock of the session ticks every second.
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(showLocalNotification).toHaveBeenCalledTimes(1);
    await act(() =>
      useSessionStore.getState().followBlock('block', Date.now() + 5 * 60_000 - 1000),
    );
    await waitFor(() => expect(showLocalNotification).toHaveBeenCalledTimes(2));
  });

  it.each([
    ['the app is on screen', 'visible', 4 * 60_000],
    ['there is more time left', 'hidden', 20 * 60_000],
  ] as const)('stays quiet while %s', async (_, visibility, leftMs) => {
    await runningBlock(visibility, leftMs);
    await new Promise((resolve) => setTimeout(resolve, 1500));
    expect(showLocalNotification).not.toHaveBeenCalled();
  });

  it('only tells the end when the block was already over', async () => {
    await endedBlock('hidden');
    await waitFor(() => expect(showLocalNotification).toHaveBeenCalledTimes(1));
    expect(showLocalNotification).not.toHaveBeenCalledWith(...warning);
  });
});
