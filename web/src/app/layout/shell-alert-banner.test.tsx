import { act, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ShellAlertBanner } from '@/app/layout/shell-alert-banner';
import { shellAlert, useShellAlert } from '@/app/layout/shell-alert';
import { renderUi } from '@/test/render';

afterEach(() => useShellAlert.setState({ alert: null }));

const base = {
  key: 'rateLimited',
  title: 'Vas muy rápido',
  body: 'Espera 30 s y vuelve a intentarlo.',
  actionLabel: 'Intentar de nuevo',
};

describe('ShellAlertBanner', () => {
  it('shows the alert as an error Banner and runs its action', async () => {
    const onAction = vi.fn();
    const { user } = renderUi(<ShellAlertBanner />);
    expect(screen.queryByRole('alert')).toBeNull();
    act(() => shellAlert.show({ ...base, onAction }));
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Vas muy rápido');
    expect(alert).toHaveTextContent('Espera 30 s y vuelve a intentarlo.');
    await user.click(within(alert).getByRole('button', { name: 'Intentar de nuevo' }));
    expect(onAction).toHaveBeenCalledTimes(1);
  });

  it('keeps the action disabled until the wait is over', () => {
    const onAction = vi.fn();
    renderUi(<ShellAlertBanner />);
    act(() =>
      shellAlert.show({
        ...base,
        onAction,
        availableAt: Date.now() + 30_000,
        waitReason: base.body,
      }),
    );
    const retry = within(screen.getByRole('alert')).getByRole('button', {
      name: 'Intentar de nuevo',
    });
    expect(retry).toHaveAttribute('aria-disabled', 'true');
  });

  it('clears only the alert with the given key', () => {
    renderUi(<ShellAlertBanner />);
    act(() => shellAlert.show({ ...base, onAction: vi.fn() }));
    act(() => shellAlert.clear('preference'));
    expect(screen.getByRole('alert')).toBeInTheDocument();
    act(() => shellAlert.clear('rateLimited'));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
