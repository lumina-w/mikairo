import { screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Header } from '@/app/layout/header';
import { shellAlert, useShellAlert } from '@/app/layout/shell-alert';
import { applyTheme } from '@/app/theme';
import type { User } from '@/features/account/use-me';
import { example } from '@/mocks/examples';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

/** jsdom has no color scheme of its own. */
function deviceTheme(dark: boolean) {
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) =>
      ({
        matches: dark && query.includes('prefers-color-scheme: dark'),
        media: query,
        addEventListener: () => undefined,
        removeEventListener: () => undefined,
      }) as unknown as MediaQueryList,
  );
}

function account(theme: User['theme'], save?: (theme: string) => Promise<Response> | Response) {
  let user: User = { ...example<User>('getMe'), theme };
  const saves: string[] = [];
  server.use(
    http.get('/me', () => HttpResponse.json(user)),
    http.patch('/me', async ({ request }) => {
      const patch = (await (request as Request).json()) as { theme: User['theme'] };
      saves.push(patch.theme);
      const answer = await save?.(patch.theme);
      if (answer) return answer;
      user = { ...user, ...patch };
      return HttpResponse.json(user);
    }),
  );
  return saves;
}

const shown = () => document.documentElement.getAttribute('data-theme');
const choice = (name: string) => screen.findByRole('radio', { name });
const openMenu = async (user: ReturnType<typeof renderUi>['user']) =>
  user.click(await screen.findByRole('button', { name: /^Cuenta de / }));

beforeEach(() => {
  mockSession.signedIn = true;
  applyTheme('system');
});
afterEach(() => {
  vi.restoreAllMocks();
  shellAlert.clear();
  applyTheme('system');
});

describe('theme of the account menu', () => {
  it('goes to light when the theme follows a dark device', async () => {
    deviceTheme(true);
    const saves = account('system');
    const { user } = renderUi(<Header onSyncClick={() => undefined} />);
    await openMenu(user);
    await user.click(await choice('Claro'));
    expect(shown()).toBe('light');
    await waitFor(() => expect(saves).toEqual(['light']));
    expect(await choice('Claro')).toBeChecked();
  });

  it('goes to dark when the theme follows a light device', async () => {
    deviceTheme(false);
    const saves = account('system');
    const { user } = renderUi(<Header onSyncClick={() => undefined} />);
    await openMenu(user);
    await user.click(await choice('Oscuro'));
    expect(shown()).toBe('dark');
    await waitFor(() => expect(saves).toEqual(['dark']));
  });

  it('takes a second choice while the first one is saved, and the last one wins', async () => {
    deviceTheme(false);
    let release: () => void = () => undefined;
    const first = new Promise<void>((resolve) => (release = resolve));
    const saves = account('light', async (theme) => {
      if (theme === 'dark') await first;
      return undefined as never;
    });
    const { user } = renderUi(<Header onSyncClick={() => undefined} />);
    await openMenu(user);
    await user.click(await choice('Oscuro'));
    expect(shown()).toBe('dark');
    await user.click(await choice('Claro'));
    expect(shown()).toBe('light');
    release();
    await waitFor(() => expect(saves).toEqual(['dark', 'light']));
    expect(shown()).toBe('light');
    expect(await choice('Claro')).toBeChecked();
  });

  it('goes back to the saved theme and says so when the save fails', async () => {
    deviceTheme(false);
    account('light', () =>
      HttpResponse.json(problem(500, 'server_error', 'Server error'), { status: 500 }),
    );
    const { user } = renderUi(<Header onSyncClick={() => undefined} />);
    await openMenu(user);
    await user.click(await choice('Oscuro'));
    await waitFor(() => expect(useShellAlert.getState().alert).not.toBeNull());
    expect(shown()).toBe('light');
  });
});
