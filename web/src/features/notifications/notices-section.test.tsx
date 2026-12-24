import { screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { NoticesSection } from '@/features/notifications/notices-section';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

describe('in-app notices', () => {
  it('links each unread notice to what it is about and marks them all read', async () => {
    const { user } = renderUi(<NoticesSection />, { route: '/settings/notifications' });
    expect(
      await screen.findByRole('link', { name: /Nuevo hito: 7 días.*Sin leer/ }),
    ).toHaveAttribute('href', expect.stringMatching(/^\/habits\//));
    expect(
      screen.getByRole('link', { name: /Tu reporte semanal está listo.*Sin leer/ }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Marcar todo como leído' }));
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Marcar todo como leído' })).toBeNull(),
    );
    expect(screen.getByRole('link', { name: /^Nuevo hito: 7 días/ })).not.toHaveAccessibleName(
      /Sin leer/,
    );
  });
});
