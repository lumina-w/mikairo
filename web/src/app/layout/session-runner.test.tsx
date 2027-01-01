import { waitFor } from '@testing-library/react';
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

/** A session whose block ended a second ago. */
async function endedBlock(visibility: DocumentVisibilityState) {
  vi.spyOn(document, 'visibilityState', 'get').mockReturnValue(visibility);
  server.use(http.get('/calendar/events', ({ response }) => response(200).json([])));
  await useSessionStore.getState().start({
    habitId: 'habit-write',
    habitTitle: 'Escribir',
    config: { work_minutes: 25, break_minutes: 5, long_break_minutes: null, cycles: 4 },
    presetId: null,
    eventInstance: 'block',
    blockEnd: Date.now() - 1000,
  });
  renderUi(<SessionRunner />);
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
