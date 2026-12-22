import { dismissToast, Toaster } from '@mikairo/ui';
import { screen, waitFor, within } from '@testing-library/react';
import { HttpResponse } from 'msw';
import { beforeEach, describe, expect, it } from 'vitest';
import { ShopPage } from '@/features/gamification/shop-page';
import { http, problem } from '@/mocks/http';
import { mockSession } from '@/mocks/state';
import { setupMockServer } from '@/test/msw';
import { renderUi } from '@/test/render';

const server = setupMockServer();

beforeEach(() => {
  mockSession.signedIn = true;
  dismissToast();
});

function renderShop() {
  return renderUi(
    <>
      <ShopPage />
      <Toaster label="Notificaciones" />
    </>,
    { route: '/shop' },
  );
}

const buyButton = () => screen.findByRole('button', { name: /^Comprar/ });

describe('shield purchase failures (W2b)', () => {
  it('points to the ways to earn coins when the balance is short', async () => {
    server.use(
      http.post('/store/streak-freezes/purchase', () =>
        HttpResponse.json(problem(422, 'insufficient_coins', 'Insufficient coins'), {
          status: 422,
        }),
      ),
    );
    const { user } = renderShop();
    await user.click(await buyButton());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos comprar el protector');
    const earn = within(alert).getByRole('link', { name: 'Cómo ganar monedas' });
    const target = earn.getAttribute('href')?.slice(1) ?? '';
    expect(document.getElementById(target)).toHaveTextContent('Saldo');
    expect(within(alert).queryByRole('button', { name: 'Intentar de nuevo' })).toBeNull();
  });

  it('buys again from the banner after a server error, then confirms with a toast', async () => {
    server.use(
      http.post(
        '/store/streak-freezes/purchase',
        () =>
          HttpResponse.json(problem(500, 'server_error', 'Server error'), {
            status: 500,
          }),
        { once: true },
      ),
    );
    const { user } = renderShop();
    await user.click(await buyButton());
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('No pudimos comprar el protector');
    await user.click(within(alert).getByRole('button', { name: 'Intentar de nuevo' }));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
    await waitFor(() =>
      expect(screen.getByRole('region', { name: 'Notificaciones' })).toHaveTextContent(
        'Protector comprado',
      ),
    );
  });
});
