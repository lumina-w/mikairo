import { screen, waitFor } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import type { User } from '@/features/account/use-me';
import { SensitiveConsentBanner } from '@/features/privacy/sensitive-consent-banner';
import { example } from '@/mocks/examples';
import { http } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
});

const withdrawn = (): User => ({ ...example<User>('getMe'), sensitive_data_consent: false });

describe('withdrawn sensitive data consent on Today (flow 05, decision 4)', () => {
  it('says nothing new is saved and gives the consent again', async () => {
    server.use(http.get('/me', () => HttpResponse.json(withdrawn()), { once: true }));
    const { user } = renderUi(<SensitiveConsentBanner />, { route: '/today' });
    expect(await screen.findByText('No estamos guardando datos nuevos')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Autorizar de nuevo' }));
    await waitFor(() =>
      expect(screen.queryByText('No estamos guardando datos nuevos')).not.toBeInTheDocument(),
    );
  });

  it('stays away while the consent is given or on other screens', async () => {
    renderUi(<SensitiveConsentBanner />, { route: '/today' });
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument());
    server.use(http.get('/me', () => HttpResponse.json(withdrawn()), { once: true }));
    renderUi(<SensitiveConsentBanner />, { route: '/week' });
    await waitFor(() =>
      expect(screen.queryByText('No estamos guardando datos nuevos')).not.toBeInTheDocument(),
    );
  });
});
